"""Event extraction and testimony event listing."""

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from app.core.enums import JobType
from app.core.errors import AppError
from app.core.permissions import (
    TestimonyAccess,
    ensure_case_operator,
    get_testimony_access,
)
from app.db.session import get_db
from app.schemas.processing import JobRead
from app.schemas.timeline import EventSummaryRead
from app.services import event_extraction_service, job_service
from app.services.testimony_service import effective_transcript
from app.workers.jobs import run_job

router = APIRouter(tags=["events"])


@router.post(
    "/testimonies/{testimony_id}/extract-events",
    response_model=JobRead,
    status_code=status.HTTP_202_ACCEPTED,
)
def extract_events(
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
            "A transcript is required before events can be extracted.",
        )
    if job_service.retries_exhausted(db, testimony.id, JobType.EXTRACT_EVENTS.value):
        raise AppError(
            409,
            "max_attempts_reached",
            "Event extraction has reached its retry limit for this testimony.",
        )

    active = job_service.active_job(db, testimony.id, JobType.EXTRACT_EVENTS.value)
    if active is not None:
        return JobRead.model_validate(active)

    job, _ = job_service.enqueue(
        db,
        job_type=JobType.EXTRACT_EVENTS.value,
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        payload={"requested_by": access.case_access.user.id},
    )
    db.commit()
    background_tasks.add_task(run_job, job.id)
    return JobRead.model_validate(job)


@router.get("/testimonies/{testimony_id}/events", response_model=list[EventSummaryRead])
def list_testimony_events(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> list[EventSummaryRead]:
    events = event_extraction_service.events_for_testimony(db, access.testimony.id)
    return [
        EventSummaryRead(
            id=event.id,
            title=event.title,
            summary=event.summary,
            actors=event.actors or [],
            objects=event.objects or [],
            action=event.action,
            chronology_index=event.chronology_index,
            approval_status=event.approval_status,
            created_at=event.created_at,
        )
        for event in events
    ]
