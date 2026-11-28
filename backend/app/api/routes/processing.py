"""Transcription and analysis endpoints. Both enqueue background work and return 202."""

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from app.core.enums import JobType, ProcessingStatus, TranscriptStatus
from app.core.errors import AppError
from app.core.permissions import (
    TestimonyAccess,
    ensure_case_operator,
    get_testimony_access,
)
from app.db.session import get_db
from app.schemas.processing import AnalysisRead, JobRead
from app.services import job_service, testimony_analysis_service, testimony_state
from app.services.testimony_service import effective_transcript
from app.workers.jobs import run_job

router = APIRouter(tags=["processing"])


@router.post(
    "/testimonies/{testimony_id}/transcribe",
    response_model=JobRead,
    status_code=status.HTTP_202_ACCEPTED,
)
def transcribe(
    background_tasks: BackgroundTasks,
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> JobRead:
    ensure_case_operator(access.case_access)
    testimony = access.testimony

    if testimony.transcript_status == TranscriptStatus.AVAILABLE.value:
        raise AppError(
            409,
            "transcript_already_present",
            "This testimony already has a transcript. Add a correction instead.",
        )
    if not testimony.original_audio_asset_id:
        raise AppError(422, "audio_required", "Attach an audio recording before transcribing.")
    if job_service.retries_exhausted(db, testimony.id, JobType.TRANSCRIBE.value):
        raise AppError(
            409,
            "max_attempts_reached",
            "Transcription has reached its retry limit. "
            "Upload a new recording or add a transcript.",
        )

    active = job_service.active_job(db, testimony.id, JobType.TRANSCRIBE.value)
    if active is not None:
        return JobRead.model_validate(active)

    testimony_state.transition(testimony, ProcessingStatus.TRANSCRIBING.value)
    job, _ = job_service.enqueue(
        db,
        job_type=JobType.TRANSCRIBE.value,
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        payload={"requested_by": access.case_access.user.id},
    )
    db.commit()
    background_tasks.add_task(run_job, job.id)
    return JobRead.model_validate(job)


@router.post(
    "/testimonies/{testimony_id}/analyse",
    response_model=JobRead,
    status_code=status.HTTP_202_ACCEPTED,
)
def analyse(
    background_tasks: BackgroundTasks,
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> JobRead:
    ensure_case_operator(access.case_access)
    testimony = access.testimony

    if not effective_transcript(testimony):
        raise AppError(
            422,
            "transcript_required",
            "A transcript is required before the testimony can be analysed.",
        )
    if job_service.retries_exhausted(db, testimony.id, JobType.ANALYSE.value):
        raise AppError(
            409,
            "max_attempts_reached",
            "Analysis has reached its retry limit. Correct the transcript and try again.",
        )

    active = job_service.active_job(db, testimony.id, JobType.ANALYSE.value)
    if active is not None:
        return JobRead.model_validate(active)

    testimony_state.transition(testimony, ProcessingStatus.ANALYSING.value)
    job, _ = job_service.enqueue(
        db,
        job_type=JobType.ANALYSE.value,
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        payload={"requested_by": access.case_access.user.id},
    )
    db.commit()
    background_tasks.add_task(run_job, job.id)
    return JobRead.model_validate(job)


@router.get("/testimonies/{testimony_id}/analysis", response_model=AnalysisRead)
def get_analysis(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> AnalysisRead:
    record = testimony_analysis_service.latest_analysis(db, access.testimony.id)
    if record is None:
        raise AppError(404, "analysis_not_found", "This testimony has not been analysed yet.")
    return testimony_analysis_service.to_read(record)
