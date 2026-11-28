"""Testimony records, transcript versions and read models."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import ProcessingStatus, TranscriptStatus
from app.core.permissions import TestimonyAccess, WitnessAccess
from app.models.testimony import Testimony, TranscriptVersion
from app.schemas.testimony import (
    TestimonyCreate,
    TestimonyDetail,
    TestimonyRead,
    TranscriptCorrectionCreate,
    TranscriptVersionRead,
)
from app.services import audit_service


def effective_transcript(testimony: Testimony) -> str | None:
    if testimony.transcript_versions:
        return testimony.transcript_versions[-1].text
    return testimony.transcript


def to_read(testimony: Testimony) -> TestimonyRead:
    return TestimonyRead.model_validate(testimony).model_copy(
        update={
            "witness_identifier": testimony.witness.identifier if testimony.witness else None,
            "original_transcript": testimony.transcript,
            "effective_transcript": effective_transcript(testimony),
        }
    )


def to_detail(testimony: Testimony) -> TestimonyDetail:
    return TestimonyDetail.model_validate(testimony).model_copy(
        update={
            "witness_identifier": testimony.witness.identifier if testimony.witness else None,
            "original_transcript": testimony.transcript,
            "effective_transcript": effective_transcript(testimony),
            "transcript_versions": [
                TranscriptVersionRead.model_validate(version)
                for version in testimony.transcript_versions
            ],
        }
    )


def create_testimony(
    db: Session, access: WitnessAccess, payload: TestimonyCreate
) -> TestimonyDetail:
    has_transcript = payload.transcript is not None
    testimony = Testimony(
        case_id=access.witness.case_id,
        witness_id=access.witness.id,
        transcript=payload.transcript,
        transcript_status=(
            TranscriptStatus.AVAILABLE.value if has_transcript else TranscriptStatus.PENDING.value
        ),
        transcript_version=1 if has_transcript else 0,
        processing_status=(
            ProcessingStatus.TRANSCRIBED.value if has_transcript else ProcessingStatus.DRAFT.value
        ),
        scenario_key=payload.scenario_key,
    )
    db.add(testimony)
    db.flush()

    if has_transcript:
        db.add(
            TranscriptVersion(
                testimony_id=testimony.id,
                version=1,
                text=payload.transcript or "",
                is_original=True,
                created_by=access.case_access.user.id,
            )
        )

    audit_service.record(
        db,
        action="testimony.created",
        target_type="testimony",
        target_id=testimony.id,
        case_id=access.witness.case_id,
        user_id=access.case_access.user.id,
        metadata={
            "witness_identifier": access.witness.identifier,
            "has_transcript": has_transcript,
        },
    )
    db.commit()
    db.refresh(testimony)
    return to_detail(testimony)


def list_for_witness(db: Session, witness_id: str) -> list[TestimonyRead]:
    testimonies = db.scalars(
        select(Testimony)
        .where(Testimony.witness_id == witness_id)
        .order_by(Testimony.submitted_at.desc())
    ).all()
    return [to_read(testimony) for testimony in testimonies]


def list_for_case(db: Session, case_id: str) -> list[TestimonyRead]:
    testimonies = db.scalars(
        select(Testimony)
        .where(Testimony.case_id == case_id)
        .order_by(Testimony.submitted_at.desc())
    ).all()
    return [to_read(testimony) for testimony in testimonies]


def add_correction(
    db: Session, access: TestimonyAccess, payload: TranscriptCorrectionCreate
) -> TranscriptVersionRead:
    testimony = access.testimony
    next_version = max((v.version for v in testimony.transcript_versions), default=0) + 1
    version = TranscriptVersion(
        testimony_id=testimony.id,
        version=next_version,
        text=payload.text,
        is_original=False,
        created_by=access.case_access.user.id,
    )
    db.add(version)
    testimony.transcript_version = next_version
    testimony.transcript_status = TranscriptStatus.AVAILABLE.value
    if testimony.processing_status == ProcessingStatus.DRAFT.value:
        testimony.processing_status = ProcessingStatus.TRANSCRIBED.value

    audit_service.record(
        db,
        action="transcript.corrected",
        target_type="testimony",
        target_id=testimony.id,
        case_id=testimony.case_id,
        user_id=access.case_access.user.id,
        metadata={"version": next_version},
    )
    db.commit()
    db.refresh(version)
    return TranscriptVersionRead.model_validate(version)
