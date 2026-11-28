"""Transcription orchestration: provider call, immutable transcript version, status."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.enums import ProcessingStatus, TranscriptStatus
from app.core.errors import AppError
from app.models.job import ProcessingJob
from app.models.media_asset import MediaAsset
from app.models.testimony import Testimony, TranscriptVersion
from app.providers.speech import get_speech
from app.providers.speech.base import SpeechRequest
from app.providers.storage import get_storage
from app.services import audit_service, testimony_state


def run_transcription(db: Session, testimony: Testimony, job: ProcessingJob) -> None:
    if not testimony.original_audio_asset_id:
        raise AppError(422, "audio_required", "Attach an audio recording before transcribing.")

    asset = db.get(MediaAsset, testimony.original_audio_asset_id)
    if asset is None:
        raise AppError(404, "media_not_found", "The original audio asset is missing.")

    audio = get_storage().read(asset.storage_key)
    witness_identifier = testimony.witness.identifier if testimony.witness else None
    result = get_speech().transcribe(
        SpeechRequest(
            audio=audio,
            mime_type=asset.mime_type,
            filename=asset.filename,
            scenario_key=testimony.scenario_key,
            witness_identifier=witness_identifier,
        )
    )

    if not testimony.transcript:
        testimony.transcript = result.text

    versions = list(testimony.transcript_versions)
    has_original = any(version.is_original for version in versions)
    if not has_original:
        next_version = max((version.version for version in versions), default=0) + 1
        version = TranscriptVersion(
            testimony_id=testimony.id,
            version=next_version,
            text=result.text,
            is_original=True,
            created_by=job.payload.get("requested_by"),
        )
        db.add(version)
        versions.append(version)

    testimony.transcript_version = max((version.version for version in versions), default=1)
    testimony.transcript_status = TranscriptStatus.AVAILABLE.value
    testimony.error_message = None
    testimony_state.transition(testimony, ProcessingStatus.TRANSCRIBED.value)

    audit_service.record(
        db,
        action="testimony.transcribed",
        target_type="testimony",
        target_id=testimony.id,
        case_id=testimony.case_id,
        user_id=job.payload.get("requested_by"),
        metadata={
            "provider": result.provider,
            "model": result.model,
            "duration_seconds": result.duration_seconds,
        },
    )
    db.commit()
