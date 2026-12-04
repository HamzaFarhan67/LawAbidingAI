"""Upload validation, storage and media metadata."""

import hashlib
import re
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.enums import (
    AssetSourceType,
    AssetType,
    ImageUsageRole,
    ProcessingStatus,
)
from app.core.errors import AppError
from app.core.ids import new_id
from app.core.permissions import MediaAccess, TestimonyAccess
from app.models.media_asset import MediaAsset
from app.providers.storage import get_storage
from app.schemas.media import MediaAssetRead
from app.services import audit_service

AUDIO_MIMES = {
    "audio/webm",
    "audio/wav",
    "audio/mpeg",
    "audio/mp4",
    "audio/ogg",
}
IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}

_SAFE_NAME = re.compile(r"[^A-Za-z0-9._ ()\[\]-]+")


def _detect(data: bytes) -> tuple[str | None, str | None]:
    """Return (mime, category) from magic bytes, never from the declared type."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "image"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "image"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "image/webp", "image"
    if data.startswith(b"RIFF") and data[8:12] == b"WAVE":
        return "audio/wav", "audio"
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        return "audio/webm", "audio"
    if data.startswith(b"ID3"):
        return "audio/mpeg", "audio"
    if len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0:
        return "audio/mpeg", "audio"
    if data.startswith(b"OggS"):
        return "audio/ogg", "audio"
    if len(data) >= 12 and data[4:8] == b"ftyp":
        brand = data[8:12]
        if brand.startswith(b"M4A") or brand.startswith(b"M4B"):
            return "audio/mp4", "audio"
        return "video/mp4", "video"
    return None, None


def _extension(filename: str, mime: str) -> str:
    suffix = Path(filename).suffix.lower()
    if 1 < len(suffix) <= 11 and suffix[1:].isalnum():
        return suffix
    return {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "audio/wav": ".wav",
        "audio/webm": ".webm",
        "audio/mpeg": ".mp3",
        "audio/mp4": ".m4a",
        "audio/ogg": ".ogg",
    }.get(mime, ".bin")


def _safe_filename(filename: str, mime: str) -> str:
    base = Path(filename or "upload").name.strip() or "upload"
    base = _SAFE_NAME.sub("_", base)
    return base[:255] or f"upload{_extension(base, mime)}"


def _validate_asset_type(asset_type: str, category: str | None, mime: str | None) -> str:
    if asset_type == AssetType.AUDIO.value:
        if category != "audio" or mime not in AUDIO_MIMES:
            raise AppError(
                422,
                "invalid_audio_file",
                "Upload a WebM, WAV, MP3, M4A or OGG audio recording.",
                field="file",
            )
        return AssetType.AUDIO.value
    if asset_type == AssetType.REFERENCE_IMAGE.value:
        if category != "image" or mime not in IMAGE_MIMES:
            raise AppError(
                422,
                "invalid_image_file",
                "Upload a JPEG, PNG or WebP image.",
                field="file",
            )
        return AssetType.REFERENCE_IMAGE.value
    raise AppError(
        422,
        "unsupported_asset_type",
        "Only audio recordings and reference images are supported in this phase.",
        field="asset_type",
    )


def to_read(asset: MediaAsset) -> MediaAssetRead:
    return MediaAssetRead.model_validate(asset)


def upload(
    db: Session,
    access: TestimonyAccess,
    *,
    filename: str,
    declared_mime: str,
    data: bytes,
    asset_type: str,
    usage_role: str | None = None,
) -> MediaAssetRead:
    if not access.case_access.is_operator:
        raise AppError(403, "operator_required", "This action requires the case operator role.")

    settings = get_settings()
    if not data:
        raise AppError(422, "empty_file", "The uploaded file is empty.", field="file")
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise AppError(
            413,
            "file_too_large",
            f"Uploads are limited to {settings.max_upload_mb} MB.",
            field="file",
        )

    mime, category = _detect(data)
    resolved_type = _validate_asset_type(asset_type, category, mime)
    assert mime is not None  # guaranteed by _validate_asset_type

    resolved_role = ImageUsageRole.ENVIRONMENT_REFERENCE.value
    if resolved_type == AssetType.REFERENCE_IMAGE.value:
        if usage_role is not None:
            try:
                resolved_role = ImageUsageRole(usage_role).value
            except ValueError as exc:
                allowed = ", ".join(role.value for role in ImageUsageRole)
                raise AppError(
                    422,
                    "invalid_usage_role",
                    f"Image usage role must be one of: {allowed}.",
                    field="usage_role",
                ) from exc

    digest = hashlib.sha256(data).hexdigest()
    existing = db.scalar(
        select(MediaAsset).where(
            MediaAsset.testimony_id == access.testimony.id,
            MediaAsset.asset_type == resolved_type,
            MediaAsset.sha256 == digest,
        )
    )
    if existing is not None:
        return to_read(existing)

    if resolved_type == AssetType.REFERENCE_IMAGE.value:
        image_count = db.scalar(
            select(func.count())
            .select_from(MediaAsset)
            .where(
                MediaAsset.testimony_id == access.testimony.id,
                MediaAsset.asset_type == AssetType.REFERENCE_IMAGE.value,
            )
        )
        if (image_count or 0) >= settings.max_images_per_testimony:
            raise AppError(
                422,
                "image_limit_reached",
                f"A testimony can have at most "
                f"{settings.max_images_per_testimony} reference images.",
                field="file",
            )

    safe_name = _safe_filename(filename, mime)
    extension = _extension(safe_name, mime)
    key = f"cases/{access.testimony.case_id}/{resolved_type}/{new_id()}{extension}"
    stored = get_storage().save(key, data)

    asset_metadata: dict[str, object] = {
        "declared_mime_type": declared_mime,
        "source": "api_upload",
    }
    if resolved_type == AssetType.REFERENCE_IMAGE.value:
        asset_metadata["usage_role"] = resolved_role

    asset = MediaAsset(
        case_id=access.testimony.case_id,
        witness_id=access.testimony.witness_id,
        testimony_id=access.testimony.id,
        asset_type=resolved_type,
        source_type=(
            AssetSourceType.OPERATOR_UPLOAD.value
            if resolved_type == AssetType.AUDIO.value
            else AssetSourceType.REFERENCE.value
        ),
        storage_key=stored.key,
        filename=safe_name,
        mime_type=mime,
        file_size=stored.size,
        sha256=stored.sha256,
        asset_metadata=asset_metadata,
        uploaded_by=access.case_access.user.id,
    )
    db.add(asset)
    db.flush()

    if resolved_type == AssetType.AUDIO.value and not access.testimony.original_audio_asset_id:
        access.testimony.original_audio_asset_id = asset.id
        if access.testimony.processing_status in {
            ProcessingStatus.DRAFT.value,
            ProcessingStatus.UPLOADED.value,
        }:
            access.testimony.processing_status = ProcessingStatus.UPLOADED.value

    audit_service.record(
        db,
        action="media.uploaded",
        target_type="media_asset",
        target_id=asset.id,
        case_id=asset.case_id,
        user_id=access.case_access.user.id,
        metadata={
            "asset_type": asset.asset_type,
            "filename": asset.filename,
            "bytes": asset.file_size,
        },
    )
    db.commit()
    db.refresh(asset)
    return to_read(asset)


def set_presentation(
    db: Session,
    access: MediaAccess,
    *,
    approved: bool,
) -> MediaAssetRead:
    """Mark or unmark an illustrative video for the read-only presentation view."""
    if not access.case_access.is_operator:
        raise AppError(403, "operator_required", "This action requires the case operator role.")
    asset = access.asset
    if asset.asset_type != AssetType.GENERATED_VIDEO.value:
        raise AppError(
            422,
            "not_presentable",
            "Only generated illustrative videos can be approved for presentation.",
            field="asset_id",
        )
    if asset.presentation_approved == approved:
        return to_read(asset)

    asset.presentation_approved = approved
    audit_service.record(
        db,
        action=(
            "media.presentation_approved"
            if approved
            else "media.presentation_unapproved"
        ),
        target_type="media_asset",
        target_id=asset.id,
        case_id=asset.case_id,
        user_id=access.case_access.user.id,
        metadata={"filename": asset.filename, "asset_type": asset.asset_type},
    )
    db.commit()
    db.refresh(asset)
    return to_read(asset)


def list_for_testimony(db: Session, testimony_id: str) -> list[MediaAssetRead]:
    assets = db.scalars(
        select(MediaAsset)
        .where(MediaAsset.testimony_id == testimony_id)
        .order_by(MediaAsset.uploaded_at)
    ).all()
    return [to_read(asset) for asset in assets]


def read_bytes(asset: MediaAsset) -> bytes:
    return get_storage().read(asset.storage_key)
