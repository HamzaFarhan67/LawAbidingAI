"""Testimony and reference image analysis, persisted as validated contracts."""

from __future__ import annotations

import hashlib
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.enums import ProcessingStatus
from app.core.errors import AppError
from app.models.analysis import TestimonyAnalysisRecord
from app.models.job import ProcessingJob
from app.models.media_asset import MediaAsset
from app.models.testimony import Testimony
from app.providers.llm import (
    ClarificationRequest,
    ImageAnalysisRequest,
    TestimonyAnalysisRequest,
    get_llm,
)
from app.providers.storage import get_storage
from app.schemas.ai import ImageAnalysis, TestimonyAnalysis
from app.schemas.processing import AnalysisRead, ImageAnalysisRead
from app.services import audit_service, clarification_service, testimony_state
from app.services.testimony_service import effective_transcript


def _input_hash(transcript: str, image_assets: list[MediaAsset]) -> str:
    digest = hashlib.sha256()
    digest.update(transcript.encode("utf-8"))
    for asset in sorted(image_assets, key=lambda item: item.id):
        digest.update(asset.sha256.encode("utf-8"))
    return digest.hexdigest()


def latest_analysis(db: Session, testimony_id: str) -> TestimonyAnalysisRecord | None:
    return db.scalar(
        select(TestimonyAnalysisRecord)
        .where(TestimonyAnalysisRecord.testimony_id == testimony_id)
        .order_by(TestimonyAnalysisRecord.created_at.desc())
    )


def to_read(record: TestimonyAnalysisRecord) -> AnalysisRead:
    analysis = TestimonyAnalysis.model_validate(record.analysis)
    images = [
        ImageAnalysisRead(
            asset_id=item["asset_id"],
            usage_role=item.get("usage_role", "environment_reference"),
            filename=item.get("filename"),
            analysis=ImageAnalysis.model_validate(item["analysis"]),
        )
        for item in record.image_analyses
    ]
    return AnalysisRead(
        id=record.id,
        testimony_id=record.testimony_id,
        scene_ready=analysis.scene_ready,
        analysis=analysis,
        image_analyses=images,
        provider_metadata=record.model_metadata,
        created_at=record.created_at,
    )


def run_analysis(db: Session, testimony: Testimony, job: ProcessingJob) -> None:
    transcript = effective_transcript(testimony)
    if not transcript:
        raise AppError(
            422,
            "transcript_required",
            "A transcript is required before a testimony can be analysed.",
        )

    llm = get_llm()
    witness_identifier = testimony.witness.identifier if testimony.witness else None
    scenario_key = testimony.scenario_key

    analysis = llm.analyse_testimony(
        TestimonyAnalysisRequest(
            transcript=transcript,
            scenario_key=scenario_key,
            witness_identifier=witness_identifier,
        )
    )

    image_assets = list(
        db.scalars(
            select(MediaAsset)
            .where(
                MediaAsset.testimony_id == testimony.id,
                MediaAsset.asset_type == "reference_image",
            )
            .order_by(MediaAsset.uploaded_at)
        ).all()
    )
    image_results: list[dict[str, Any]] = []
    for asset in image_assets:
        usage_role = str(asset.asset_metadata.get("usage_role", "environment_reference"))
        image = llm.analyse_image(
            ImageAnalysisRequest(
                image=get_storage().read(asset.storage_key),
                mime_type=asset.mime_type,
                usage_role=usage_role,
                filename=asset.filename,
                scenario_key=scenario_key,
                witness_identifier=witness_identifier,
            )
        )
        image_results.append(
            {
                "asset_id": asset.id,
                "usage_role": usage_role,
                "filename": asset.filename,
                "analysis": image.model_dump(mode="json"),
            }
        )

    input_hash = _input_hash(transcript, image_assets)
    db.execute(
        delete(TestimonyAnalysisRecord).where(
            TestimonyAnalysisRecord.testimony_id == testimony.id
        )
    )
    record = TestimonyAnalysisRecord(
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        analysis=analysis.model_dump(mode="json"),
        image_analyses=image_results,
        input_hash=input_hash,
        model_metadata={"provider": llm.name, "model": llm.model},
    )
    db.add(record)

    plan = llm.plan_clarification(
        ClarificationRequest(
            transcript=transcript,
            analysis=analysis,
            scenario_key=scenario_key,
            witness_identifier=witness_identifier,
        )
    )
    created, filtered = clarification_service.create_questions(db, testimony, plan)
    db.flush()

    pending = any(
        question.status == "pending"
        for question in clarification_service.questions_for(db, testimony.id)
    )
    testimony.error_message = None
    testimony_state.transition(
        testimony,
        (
            ProcessingStatus.AWAITING_CLARIFICATION.value
            if pending
            else ProcessingStatus.READY_FOR_GENERATION.value
        ),
    )

    audit_service.record(
        db,
        action="testimony.analysed",
        target_type="testimony",
        target_id=testimony.id,
        case_id=testimony.case_id,
        user_id=job.payload.get("requested_by"),
        metadata={
            "provider": llm.name,
            "model": llm.model,
            "questions_created": created,
            "questions_filtered": filtered,
            "images_analysed": len(image_results),
        },
    )
    db.commit()
