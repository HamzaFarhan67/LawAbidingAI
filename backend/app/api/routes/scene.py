"""Scene specification endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.permissions import (
    TestimonyAccess,
    ensure_case_operator,
    get_testimony_access,
)
from app.db.session import get_db
from app.schemas.processing import SceneSpecificationRead
from app.services import scene_generation_service

router = APIRouter(tags=["scene"])


@router.get(
    "/testimonies/{testimony_id}/scene-specifications",
    response_model=list[SceneSpecificationRead],
)
def list_scene_specifications(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> list[SceneSpecificationRead]:
    return scene_generation_service.list_for_testimony(db, access.testimony.id)


@router.get(
    "/testimonies/{testimony_id}/scene-specifications/latest",
    response_model=SceneSpecificationRead,
)
def latest_scene_specification(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> SceneSpecificationRead:
    record = scene_generation_service.latest_scene(db, access.testimony.id)
    if record is None:
        raise AppError(
            404,
            "scene_specification_not_found",
            "No scene specification has been built for this testimony yet.",
        )
    return scene_generation_service.to_read(record)


@router.post(
    "/testimonies/{testimony_id}/scene-specifications",
    response_model=SceneSpecificationRead,
    status_code=status.HTTP_201_CREATED,
)
def build_scene_specification(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> SceneSpecificationRead:
    ensure_case_operator(access.case_access)
    return scene_generation_service.build_scene_specification(db, access)
