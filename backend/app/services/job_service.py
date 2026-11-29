"""DB-backed background job queue with active-job deduplication and bounded retries."""

from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import JobStatus
from app.core.time import utcnow
from app.models.job import ProcessingJob

ACTIVE_STATUSES = {JobStatus.QUEUED.value, JobStatus.RUNNING.value}


def latest_job(
    db: Session, testimony_id: str | None, job_type: str
) -> ProcessingJob | None:
    return db.scalar(
        select(ProcessingJob)
        .where(
            ProcessingJob.testimony_id == testimony_id,
            ProcessingJob.job_type == job_type,
        )
        .order_by(ProcessingJob.created_at.desc())
    )


def active_job(db: Session, testimony_id: str | None, job_type: str) -> ProcessingJob | None:
    return db.scalar(
        select(ProcessingJob)
        .where(
            ProcessingJob.testimony_id == testimony_id,
            ProcessingJob.job_type == job_type,
            ProcessingJob.status.in_(ACTIVE_STATUSES),
        )
        .order_by(ProcessingJob.created_at.desc())
    )


def retries_exhausted(db: Session, testimony_id: str | None, job_type: str) -> bool:
    job = latest_job(db, testimony_id, job_type)
    return bool(
        job is not None
        and job.status == JobStatus.FAILED.value
        and job.attempts >= job.max_attempts
    )


def enqueue(
    db: Session,
    *,
    job_type: str,
    case_id: str,
    testimony_id: str | None = None,
    payload: dict[str, Any] | None = None,
    reuse_failed: bool = True,
) -> tuple[ProcessingJob, bool]:
    """Return (job, created). A retry may reuse the most recent failed job."""
    active = active_job(db, testimony_id, job_type)
    if active is not None:
        return active, False

    latest = latest_job(db, testimony_id, job_type)
    if (
        reuse_failed
        and latest is not None
        and latest.status == JobStatus.FAILED.value
        and latest.attempts < latest.max_attempts
    ):
        latest.status = JobStatus.QUEUED.value
        latest.payload = payload or {}
        latest.error_code = None
        latest.error_message = None
        latest.started_at = None
        latest.finished_at = None
        db.flush()
        return latest, True

    job = ProcessingJob(
        case_id=case_id,
        testimony_id=testimony_id,
        job_type=job_type,
        status=JobStatus.QUEUED.value,
        payload=payload or {},
    )
    db.add(job)
    db.flush()
    return job, True


def start(db: Session, job: ProcessingJob) -> None:
    job.status = JobStatus.RUNNING.value
    job.attempts += 1
    job.started_at = utcnow()
    job.error_code = None
    job.error_message = None
    db.flush()


def succeed(db: Session, job: ProcessingJob) -> None:
    job.status = JobStatus.SUCCEEDED.value
    job.finished_at = utcnow()
    db.flush()


def fail(db: Session, job: ProcessingJob, *, code: str, message: str) -> None:
    job.status = JobStatus.FAILED.value
    job.error_code = code
    job.error_message = message[:2000]
    job.finished_at = utcnow()
    db.flush()
