"""Correlation trigger endpoint."""

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from app.core.permissions import TestimonyAccess, ensure_case_operator, get_testimony_access
from app.db.session import get_db
from app.schemas.processing import JobRead
from app.services import correlation_service
from app.workers.jobs import run_job

router = APIRouter(tags=["correlation"])


@router.post(
    "/testimonies/{testimony_id}/correlate",
    response_model=JobRead,
    status_code=status.HTTP_202_ACCEPTED,
)
def correlate(
    background_tasks: BackgroundTasks,
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> JobRead:
    ensure_case_operator(access.case_access)
    job, created = correlation_service.request_correlation(db, access)
    if created:
        background_tasks.add_task(run_job, job.id)
    return JobRead.model_validate(job)
