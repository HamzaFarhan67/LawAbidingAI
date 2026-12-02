"""Video generation request and status endpoints."""

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.permissions import (
    TestimonyAccess,
    ensure_case_operator,
    get_testimony_access,
)
from app.db.session import get_db
from app.schemas.video import VideoGenerationRead, VideoGenerationRequest
from app.services import video_generation_service
from app.workers.jobs import run_job

router = APIRouter(tags=["video"])


@router.post(
    "/testimonies/{testimony_id}/generate-video",
    response_model=VideoGenerationRead,
    status_code=status.HTTP_202_ACCEPTED,
)
def generate_video(
    background_tasks: BackgroundTasks,
    payload: VideoGenerationRequest | None = None,
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> VideoGenerationRead:
    ensure_case_operator(access.case_access)
    generation, job = video_generation_service.request_generation(
        db, access, duration_seconds=payload.duration_seconds if payload else None
    )
    if job is not None:
        background_tasks.add_task(run_job, job.id)
    read = video_generation_service.to_read(generation)
    if job is not None:
        read = read.model_copy(update={"job_id": job.id})
    return read


@router.get(
    "/testimonies/{testimony_id}/generation-status",
    response_model=VideoGenerationRead,
)
def generation_status(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> VideoGenerationRead:
    generation = video_generation_service.latest_for_testimony(db, access.testimony.id)
    if generation is None:
        raise AppError(
            404,
            "generation_not_found",
            "No video generation has been requested for this testimony.",
        )
    return video_generation_service.to_read(generation)


@router.get(
    "/testimonies/{testimony_id}/video-generations",
    response_model=list[VideoGenerationRead],
)
def list_generations(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> list[VideoGenerationRead]:
    return video_generation_service.list_for_testimony(db, access.testimony.id)
