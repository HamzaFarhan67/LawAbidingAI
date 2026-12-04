"""Video generation orchestration: eligibility, attempts, provider flow and asset linkage."""

from __future__ import annotations

import hashlib
import shutil
import subprocess
import tempfile
import time

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.enums import (
    AssetSourceType,
    AssetType,
    JobType,
    ProcessingStatus,
    VideoGenerationStatus,
)
from app.core.errors import AppError
from app.core.ids import new_id
from app.core.permissions import TestimonyAccess
from app.core.time import utcnow
from app.models.job import ProcessingJob
from app.models.media_asset import MediaAsset
from app.models.scene import SceneSpecificationRecord
from app.models.testimony import Testimony
from app.models.video import VideoGeneration
from app.providers.storage import get_storage
from app.providers.video import (
    VideoProviderError,
    VideoReferenceImage,
    VideoRequest,
    get_video,
)
from app.providers.video.base import ILLUSTRATIVE_CAPTION, VideoCapabilities
from app.providers.video.subtitles import build_dialogue_srt, burn_srt, extract_dialogue
from app.schemas.ai import SceneSpecification
from app.schemas.video import VideoGenerationRead
from app.services import audit_service, job_service, scene_generation_service, testimony_state
from app.services.testimony_service import effective_transcript

MAX_REFERENCE_IMAGES = 3
WEB_VIDEO_MAX_BYTES = 4_000_000
WEB_VIDEO_CRF = 26


def _web_optimise_video(data: bytes) -> tuple[bytes, bool]:
    """Return a smaller H.264 MP4 for browser playback when FFmpeg is available."""
    if len(data) <= WEB_VIDEO_MAX_BYTES:
        return data, False
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        return data, False
    with tempfile.TemporaryDirectory(prefix="lawabiding-web-video-") as temp_dir:
        source = f"{temp_dir}/source.mp4"
        target = f"{temp_dir}/web.mp4"
        with open(source, "wb") as handle:
            handle.write(data)
        command = [
            ffmpeg,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            source,
            "-vf",
            "scale=1280:720:force_original_aspect_ratio=decrease",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            str(WEB_VIDEO_CRF),
            "-pix_fmt",
            "yuv420p",
            "-an",
            "-movflags",
            "+faststart",
            target,
        ]
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode != 0:
            return data, False
        with open(target, "rb") as handle:
            compressed = handle.read()
        if not compressed or len(compressed) >= len(data):
            return data, False
        return compressed, True


_ACTIVE_STATUSES = {
    VideoGenerationStatus.QUEUED.value,
    VideoGenerationStatus.RUNNING.value,
}
_ELIGIBLE_STATUSES = {
    ProcessingStatus.READY_FOR_GENERATION.value,
    ProcessingStatus.GENERATION_FAILED.value,
    ProcessingStatus.COMPLETED.value,
}


def _entity_descriptions(
    scene: SceneSpecification, witness_identifier: str | None = None
) -> list[str]:
    descriptions: list[str] = []
    for entity in scene.entities:
        label = entity.label.value.strip()
        lowered = label.lower()
        if (
            witness_identifier
            and witness_identifier.lower() in lowered
            and "witness" in lowered
        ):
            continue
        attributes = "; ".join(
            attribute.value.strip()
            for attribute in entity.attributes
            if attribute.value.strip()
        )
        description = f"{entity.kind}: {label}"
        if attributes:
            description = f"{description} ({attributes})"
        descriptions.append(description)
    return descriptions


def latest_for_testimony(db: Session, testimony_id: str) -> VideoGeneration | None:
    return db.scalar(
        select(VideoGeneration)
        .where(VideoGeneration.testimony_id == testimony_id)
        .order_by(VideoGeneration.created_at.desc())
    )


def list_for_testimony(db: Session, testimony_id: str) -> list[VideoGenerationRead]:
    records = db.scalars(
        select(VideoGeneration)
        .where(VideoGeneration.testimony_id == testimony_id)
        .order_by(VideoGeneration.created_at.desc())
    ).all()
    return [to_read(record) for record in records]


def to_read(generation: VideoGeneration) -> VideoGenerationRead:
    return VideoGenerationRead.model_validate(generation)


def _active_for_scene(
    db: Session, testimony_id: str, scene_specification_id: str
) -> VideoGeneration | None:
    return db.scalar(
        select(VideoGeneration)
        .where(
            VideoGeneration.testimony_id == testimony_id,
            VideoGeneration.scene_specification_id == scene_specification_id,
            VideoGeneration.status.in_(_ACTIVE_STATUSES),
        )
        .order_by(VideoGeneration.created_at.desc())
    )


def request_generation(
    db: Session,
    access: TestimonyAccess,
    *,
    duration_seconds: int | None = None,
) -> tuple[VideoGeneration, ProcessingJob | None]:
    if not access.case_access.is_operator:
        raise AppError(403, "operator_required", "This action requires the case operator role.")

    testimony = access.testimony
    scene_record = scene_generation_service.latest_scene(db, testimony.id)
    if scene_record is None:
        raise AppError(
            409,
            "scene_specification_required",
            "Build a scene specification before generating a video.",
        )

    settings = get_settings()
    if duration_seconds is None:
        raw_actions = (
            scene_record.specification.get("actions", [])
            if isinstance(scene_record.specification, dict)
            else []
        )
        actions = raw_actions if isinstance(raw_actions, list) else []
        duration = max(6, min(30, 3 * max(1, len(actions))))
    else:
        duration = max(1, min(30, duration_seconds))

    active = _active_for_scene(db, testimony.id, scene_record.id)
    if active is not None:
        return active, None

    if testimony.processing_status not in _ELIGIBLE_STATUSES:
        raise AppError(
            409,
            "scene_not_ready",
            "The testimony must be ready for generation, or have a failed or completed video.",
        )

    latest = latest_for_testimony(db, testimony.id)
    if latest is not None and latest.scene_specification_id == scene_record.id:
        if latest.status == VideoGenerationStatus.FAILED.value:
            latest.status = VideoGenerationStatus.QUEUED.value
            latest.error_message = None
            latest.started_at = None
            latest.finished_at = None
            latest.provider_job_id = None
            latest.parameters = {**latest.parameters, "duration_seconds": duration}
            testimony_state.transition(testimony, ProcessingStatus.GENERATING.value)
            job, _ = job_service.enqueue(
                db,
                job_type=JobType.GENERATE_VIDEO.value,
                case_id=testimony.case_id,
                testimony_id=testimony.id,
                payload={
                    "generation_id": latest.id,
                    "requested_by": access.case_access.user.id,
                },
            )
            audit_service.record(
                db,
                action="video.retry_requested",
                target_type="video_generation",
                target_id=latest.id,
                case_id=testimony.case_id,
                user_id=access.case_access.user.id,
                metadata={"attempts": latest.attempts, "max_attempts": latest.max_attempts},
            )
            db.commit()
            return latest, job

    provider = get_video()
    generation = VideoGeneration(
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        scene_specification_id=scene_record.id,
        status=VideoGenerationStatus.QUEUED.value,
        attempts=0,
        max_attempts=settings.max_video_attempts,
        provider=provider.name,
        model=settings.video_model or provider.model,
        parameters={
            "scene_specification_version": scene_record.version,
            "duration_seconds": duration,
            "reference_image_limit": MAX_REFERENCE_IMAGES,
            "input_hash": scene_record.input_hash,
        },
        created_by=access.case_access.user.id,
    )
    db.add(generation)
    db.flush()

    testimony_state.transition(testimony, ProcessingStatus.GENERATING.value)
    job, _ = job_service.enqueue(
        db,
        job_type=JobType.GENERATE_VIDEO.value,
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        payload={
            "generation_id": generation.id,
            "requested_by": access.case_access.user.id,
        },
        reuse_failed=False,
    )
    audit_service.record(
        db,
        action="video.requested",
        target_type="video_generation",
        target_id=generation.id,
        case_id=testimony.case_id,
        user_id=access.case_access.user.id,
        metadata={"scene_specification_id": scene_record.id},
    )
    db.commit()
    db.refresh(generation)
    return generation, job


def _wait_for_provider(provider, job_ref: str) -> None:
    deadline = time.monotonic() + provider.max_wait_seconds
    while time.monotonic() < deadline:
        job = provider.poll(job_ref)
        if job.status == "succeeded":
            return
        if job.status == "failed":
            raise VideoProviderError(job.error or "The video provider reported a failure.")
        time.sleep(provider.poll_interval_seconds)
    raise VideoProviderError("The video provider timed out.")


def run_generation(db: Session, testimony: Testimony, job: ProcessingJob) -> None:
    generation_id = job.payload.get("generation_id")
    if not generation_id:
        raise AppError(422, "generation_missing", "The video job has no generation record.")

    generation = db.get(VideoGeneration, generation_id)
    if generation is None:
        raise AppError(404, "generation_not_found", "The video generation record is missing.")
    if generation.status not in {
        VideoGenerationStatus.QUEUED.value,
        VideoGenerationStatus.RUNNING.value,
    }:
        raise AppError(409, "generation_not_queued", "This video generation is not queued.")

    generation.status = VideoGenerationStatus.RUNNING.value
    generation.attempts = job.attempts
    generation.started_at = utcnow()
    generation.error_message = None
    db.flush()

    scene_record = db.get(SceneSpecificationRecord, generation.scene_specification_id)
    if scene_record is None:
        raise AppError(404, "scene_specification_not_found", "The scene specification is missing.")
    scene = SceneSpecification.model_validate(scene_record.specification)

    settings = get_settings()
    raw_duration = generation.parameters.get(
        "duration_seconds", settings.openrouter_video_duration
    )
    try:
        duration = int(raw_duration)
    except (TypeError, ValueError):
        duration = int(settings.openrouter_video_duration)
    duration = max(1, min(30, duration))

    images = list(
        db.scalars(
            select(MediaAsset)
            .where(
                MediaAsset.testimony_id == testimony.id,
                MediaAsset.asset_type == AssetType.REFERENCE_IMAGE.value,
            )
            .order_by(MediaAsset.uploaded_at)
        ).all()
    )
    used_images = images[:MAX_REFERENCE_IMAGES]
    storage = get_storage()
    references = [
        VideoReferenceImage(
            data=storage.read(asset.storage_key),
            mime_type=asset.mime_type,
            filename=asset.filename,
            usage_role=str(asset.asset_metadata.get("usage_role", "environment_reference")),
        )
        for asset in used_images
    ]

    provider = get_video()
    capabilities: VideoCapabilities = provider.capabilities()
    if references and not capabilities.image_conditioned:
        references = []
    elif references and not capabilities.multiple_references:
        references = references[:1]

    actions = [action.value for action in scene.actions]
    dialogue = extract_dialogue(" ".join(actions))
    witness_identifier = testimony.witness.identifier if testimony.witness else "Witness"
    request = VideoRequest(
        witness_identifier=witness_identifier,
        title=scene.title,
        summary=scene.summary,
        setting=scene.setting.value,
        actions=actions,
        entities=_entity_descriptions(scene, witness_identifier),
        spatial=[attribute.value for attribute in scene.spatial],
        temporal=[attribute.value for attribute in scene.temporal],
        uncertainties=[attribute.value for attribute in scene.uncertainties],
        notes=scene.notes,
        dialogue=dialogue,
        reference_images=references,
        scenario_key=testimony.scenario_key,
        parameters={
            "generation_id": generation.id,
            "scene_specification_version": scene_record.version,
            "duration_seconds": duration,
            "reference_images_used": len(references),
            "reference_images_ignored": max(0, len(images) - len(references)),
        },
    )

    provider_job_ref = provider.submit(request)
    generation.provider_job_id = provider_job_ref
    db.flush()
    _wait_for_provider(provider, provider_job_ref)
    data = provider.fetch(provider_job_ref)

    transcript = effective_transcript(testimony) or ""
    srt = build_dialogue_srt(actions, transcript, duration)
    margin_v = 110 if provider.name == "mock_ffmpeg" else 40
    subtitled = burn_srt(data, srt, margin_v=margin_v)
    subtitles_burned = subtitled is not None
    if subtitled is not None:
        data = subtitled
    data, web_optimised = _web_optimise_video(data)

    key = f"cases/{testimony.case_id}/generated_video/{new_id()}.mp4"
    stored = storage.save(key, data)
    witness_label = testimony.witness.identifier if testimony.witness else "witness"
    asset = MediaAsset(
        case_id=testimony.case_id,
        witness_id=testimony.witness_id,
        testimony_id=testimony.id,
        asset_type=AssetType.GENERATED_VIDEO.value,
        source_type=AssetSourceType.SYSTEM_GENERATED.value,
        storage_key=stored.key,
        filename=f"{witness_label}-illustrative-v{scene_record.version}.mp4",
        mime_type="video/mp4",
        file_size=stored.size,
        sha256=stored.sha256,
        asset_metadata={
            "generation_id": generation.id,
            "scene_specification_id": scene_record.id,
            "scene_specification_version": scene_record.version,
            "provider": provider.name,
            "model": generation.model,
            "caption": ILLUSTRATIVE_CAPTION,
            "duration_seconds": duration,
            "reference_images_used": len(references),
            "reference_images_ignored": max(0, len(images) - len(references)),
            "subtitles_burned": subtitles_burned,
            "web_optimised": web_optimised,
            "illustrative": True,
        },
        uploaded_by=job.payload.get("requested_by"),
    )
    db.add(asset)
    db.flush()

    generation.status = VideoGenerationStatus.SUCCEEDED.value
    generation.output_asset_id = asset.id
    generation.error_message = None
    generation.finished_at = utcnow()
    generation.parameters = {
        **generation.parameters,
        "duration_seconds": duration,
        "reference_images_used": len(references),
        "reference_images_ignored": max(0, len(images) - len(references)),
        "subtitles_burned": subtitles_burned,
        "output_sha256": hashlib.sha256(data).hexdigest(),
    }
    testimony.error_message = None
    testimony_state.transition(testimony, ProcessingStatus.COMPLETED.value)

    audit_service.record(
        db,
        action="video.generated",
        target_type="video_generation",
        target_id=generation.id,
        case_id=testimony.case_id,
        user_id=job.payload.get("requested_by"),
        metadata={
            "asset_id": asset.id,
            "scene_specification_version": scene_record.version,
            "bytes": stored.size,
            "reference_images_used": len(references),
        },
    )
    db.commit()
