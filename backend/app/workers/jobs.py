"""Background job entry point. Runs provider work outside the request transaction."""

from __future__ import annotations

import logging

from app.core.enums import JobStatus, JobType, ProcessingStatus, VideoGenerationStatus
from app.core.errors import AppError
from app.core.time import utcnow
from app.db.session import SessionLocal
from app.models.job import ProcessingJob
from app.models.testimony import Testimony
from app.models.video import VideoGeneration
from app.services import job_service, testimony_state

logger = logging.getLogger(__name__)

_FAILED_STATUS = {
    JobType.TRANSCRIBE.value: ProcessingStatus.TRANSCRIPTION_FAILED.value,
    JobType.ANALYSE.value: ProcessingStatus.ANALYSIS_FAILED.value,
    JobType.GENERATE_VIDEO.value: ProcessingStatus.GENERATION_FAILED.value,
}


def _dispatch(db, job: ProcessingJob) -> None:
    testimony = db.get(Testimony, job.testimony_id) if job.testimony_id else None
    if testimony is None:
        raise AppError(404, "testimony_not_found", "The testimony for this job no longer exists.")

    if job.job_type == JobType.TRANSCRIBE.value:
        from app.services.transcription_service import run_transcription

        run_transcription(db, testimony, job)
    elif job.job_type == JobType.ANALYSE.value:
        from app.services.testimony_analysis_service import run_analysis

        run_analysis(db, testimony, job)
    elif job.job_type == JobType.GENERATE_VIDEO.value:
        from app.services.video_generation_service import run_generation

        run_generation(db, testimony, job)
    elif job.job_type == JobType.EXTRACT_EVENTS.value:
        from app.services.event_extraction_service import run_event_extraction

        run_event_extraction(db, testimony, job)
    elif job.job_type == JobType.CORRELATE_EVENTS.value:
        from app.services.correlation_service import run_correlation

        run_correlation(db, testimony, job)
    else:
        raise AppError(
            501,
            "job_type_unavailable",
            f"The '{job.job_type}' job is not implemented in this build.",
        )


def run_job(job_id: str) -> None:
    with SessionLocal() as db:
        job = db.get(ProcessingJob, job_id)
        if job is None or job.status != JobStatus.QUEUED.value:
            return

        job_service.start(db, job)
        db.commit()

        try:
            _dispatch(db, job)
        except Exception as exc:  # noqa: BLE001 - failures must be recorded, not raised
            db.rollback()
            job = db.get(ProcessingJob, job_id)
            if job is None:
                return
            message = getattr(exc, "message", None) or str(exc) or exc.__class__.__name__
            code = getattr(exc, "code", "processing_failed")
            logger.warning("Job %s failed: %s", job_id, message)
            job_service.fail(db, job, code=code, message=message)

            if job.job_type == JobType.GENERATE_VIDEO.value:
                generation = db.get(VideoGeneration, job.payload.get("generation_id"))
                if generation is not None:
                    generation.status = VideoGenerationStatus.FAILED.value
                    generation.attempts = job.attempts
                    generation.error_message = message[:2000]
                    generation.finished_at = utcnow()

            if job.job_type == JobType.CORRELATE_EVENTS.value:
                from app.models.timeline import TimelineUpdate
                from app.services import audit_service

                update = db.get(TimelineUpdate, job.payload.get("update_id"))
                if update is not None:
                    update.requires_correlation = True
                audit_service.record(
                    db,
                    action="correlation.failed",
                    target_type="timeline_update",
                    target_id=job.payload.get("update_id"),
                    case_id=job.case_id,
                    user_id=job.payload.get("requested_by"),
                    metadata={
                        "testimony_id": job.testimony_id,
                        "error": message[:300],
                    },
                )

            if job.testimony_id:
                testimony = db.get(Testimony, job.testimony_id)
                if testimony is not None:
                    target = _FAILED_STATUS.get(job.job_type)
                    if target and testimony_state.can_transition(
                        testimony.processing_status, target
                    ):
                        testimony.processing_status = target
                    testimony.error_message = message[:2000]
            db.commit()
            return

        job = db.get(ProcessingJob, job_id)
        if job is not None:
            job_service.succeed(db, job)
            db.commit()
