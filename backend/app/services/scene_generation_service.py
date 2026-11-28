"""Versioned scene specification generation from validated analysis and answers."""

from __future__ import annotations

import hashlib

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import Certainty, ProcessingStatus, QuestionStatus, SourceType
from app.core.errors import AppError
from app.core.permissions import TestimonyAccess
from app.models.media_asset import MediaAsset
from app.models.scene import SceneSpecificationRecord
from app.models.testimony import Testimony
from app.providers.llm import AnswerContext, SceneSpecificationRequest, get_llm
from app.schemas.ai import SceneAttribute, TestimonyAnalysis
from app.schemas.processing import SceneSpecificationRead
from app.services import audit_service, clarification_service, testimony_state
from app.services.testimony_analysis_service import latest_analysis
from app.services.testimony_service import effective_transcript


def latest_scene(db: Session, testimony_id: str) -> SceneSpecificationRecord | None:
    return db.scalar(
        select(SceneSpecificationRecord)
        .where(SceneSpecificationRecord.testimony_id == testimony_id)
        .order_by(SceneSpecificationRecord.version.desc())
    )


def to_read(record: SceneSpecificationRecord) -> SceneSpecificationRead:
    return SceneSpecificationRead(
        id=record.id,
        testimony_id=record.testimony_id,
        version=record.version,
        specification=record.specification,
        source_references=record.source_references,
        provider_metadata=record.model_metadata,
        created_at=record.created_at,
    )


def list_for_testimony(db: Session, testimony_id: str) -> list[SceneSpecificationRead]:
    records = db.scalars(
        select(SceneSpecificationRecord)
        .where(SceneSpecificationRecord.testimony_id == testimony_id)
        .order_by(SceneSpecificationRecord.version.desc())
    ).all()
    return [to_read(record) for record in records]


def _input_hash(
    transcript: str,
    image_assets: list[MediaAsset],
    answers: list[AnswerContext],
) -> str:
    digest = hashlib.sha256()
    digest.update(transcript.encode("utf-8"))
    for asset in sorted(image_assets, key=lambda item: item.id):
        digest.update(asset.sha256.encode("utf-8"))
    for answer in answers:
        digest.update(f"{answer.key}:{answer.answer_kind}:{answer.answer}".encode())
    return digest.hexdigest()


def build_scene_specification(
    db: Session, access: TestimonyAccess
) -> SceneSpecificationRead:
    testimony: Testimony = access.testimony
    analysis_record = latest_analysis(db, testimony.id)
    if analysis_record is None:
        raise AppError(
            409,
            "analysis_required",
            "Analyse the testimony before building a scene specification.",
        )

    questions = clarification_service.questions_for(db, testimony.id)
    if any(question.status == QuestionStatus.PENDING.value for question in questions):
        raise AppError(
            409,
            "clarification_incomplete",
            "Answer the remaining clarification questions first.",
        )

    transcript = effective_transcript(testimony) or ""
    answers: list[AnswerContext] = []
    for question in questions:
        if question.answers:
            answer = question.answers[-1]
            answers.append(
                AnswerContext(
                    key=question.key,
                    question=question.text,
                    answer=answer.answer_text,
                    answer_kind=answer.answer_kind,
                )
            )

    llm = get_llm()
    analysis = TestimonyAnalysis.model_validate(analysis_record.analysis)
    witness_identifier = testimony.witness.identifier if testimony.witness else None
    scene = llm.build_scene_specification(
        SceneSpecificationRequest(
            transcript=transcript,
            analysis=analysis,
            answers=answers,
            scenario_key=testimony.scenario_key,
            witness_identifier=witness_identifier,
        )
    )

    for answer in answers:
        scene.clarifications.append(
            SceneAttribute(
                value=answer.answer,
                source_type=SourceType.CLARIFICATION_RESPONSE,
                certainty=(
                    Certainty.UNKNOWN
                    if answer.answer_kind == "unknown"
                    else Certainty.EXPLICIT
                ),
                excerpt=answer.answer,
                explanation=(
                    "The witness did not provide this detail; it remains unknown."
                    if answer.answer_kind == "unknown"
                    else None
                ),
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
    digest = _input_hash(transcript, image_assets, answers)

    latest = latest_scene(db, testimony.id)
    if latest is not None and latest.input_hash == digest:
        return to_read(latest)

    version = (latest.version if latest is not None else 0) + 1
    source_references = [
        {
            "type": "testimony",
            "testimony_id": testimony.id,
            "transcript_version": testimony.transcript_version,
        }
    ]
    for asset in image_assets:
        source_references.append(
            {
                "type": "reference_image",
                "asset_id": asset.id,
                "filename": asset.filename,
                "sha256": asset.sha256,
                "usage_role": asset.asset_metadata.get("usage_role", "environment_reference"),
            }
        )

    record = SceneSpecificationRecord(
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        version=version,
        specification=scene.model_dump(mode="json"),
        source_references=source_references,
        input_hash=digest,
        model_metadata={"provider": llm.name, "model": llm.model},
        created_by=access.case_access.user.id,
    )
    db.add(record)
    testimony.error_message = None
    testimony_state.transition(testimony, ProcessingStatus.READY_FOR_GENERATION.value)

    audit_service.record(
        db,
        action="scene_specification.created",
        target_type="scene_specification",
        target_id=record.id,
        case_id=testimony.case_id,
        user_id=access.case_access.user.id,
        metadata={"version": version, "answers": len(answers), "images": len(image_assets)},
    )
    db.commit()
    db.refresh(record)
    return to_read(record)
