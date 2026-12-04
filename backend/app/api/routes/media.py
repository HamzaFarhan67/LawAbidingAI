"""Media upload, listing and authenticated content delivery."""

from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import (
    MediaAccess,
    TestimonyAccess,
    get_media_access,
    get_testimony_access,
)
from app.db.session import get_db
from app.schemas.media import MediaAssetRead, PresentationUpdate
from app.services import media_service

router = APIRouter(tags=["media"])


@router.post(
    "/testimonies/{testimony_id}/media",
    response_model=MediaAssetRead,
    status_code=201,
)
async def upload_media(
    testimony_id: str,
    file: UploadFile = File(...),
    asset_type: str = Form(...),
    usage_role: str | None = Form(default=None),
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> MediaAssetRead:
    settings = get_settings()
    limit = settings.max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    return media_service.upload(
        db,
        access,
        filename=file.filename or "upload",
        declared_mime=file.content_type or "",
        data=data,
        asset_type=asset_type,
        usage_role=usage_role,
    )


@router.get("/testimonies/{testimony_id}/media", response_model=list[MediaAssetRead])
def list_media(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> list[MediaAssetRead]:
    return media_service.list_for_testimony(db, access.testimony.id)


@router.get("/media/{asset_id}", response_model=MediaAssetRead)
def get_media(
    access: MediaAccess = Depends(get_media_access),
) -> MediaAssetRead:
    return media_service.to_read(access.asset)


@router.patch("/media/{asset_id}/presentation", response_model=MediaAssetRead)
def update_presentation(
    payload: PresentationUpdate,
    access: MediaAccess = Depends(get_media_access),
    db: Session = Depends(get_db),
) -> MediaAssetRead:
    """Operator-only: include or exclude this clip from the presentation view."""
    return media_service.set_presentation(
        db,
        access,
        approved=payload.presentation_approved,
    )


@router.get("/media/{asset_id}/content")
def get_media_content(
    access: MediaAccess = Depends(get_media_access),
) -> Response:
    data = media_service.read_bytes(access.asset)
    encoded_name = quote(access.asset.filename)
    return Response(
        content=data,
        media_type=access.asset.mime_type,
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{encoded_name}",
            "Cache-Control": "private, max-age=60",
            "X-Content-Type-Options": "nosniff",
        },
    )
