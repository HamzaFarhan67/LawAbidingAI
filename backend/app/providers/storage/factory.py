"""Storage provider selection."""

from functools import lru_cache

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.providers.storage.base import StorageProvider
from app.providers.storage.local import LocalStorageProvider
from app.providers.storage.s3 import S3StorageProvider

_REQUIRED_S3_FIELDS = (
    ("S3_BUCKET", "s3_bucket"),
    ("S3_ACCESS_KEY_ID", "s3_access_key_id"),
    ("S3_SECRET_ACCESS_KEY", "s3_secret_access_key"),
)


def _build_s3(settings: Settings) -> S3StorageProvider:
    missing = [
        env_name
        for env_name, attr in _REQUIRED_S3_FIELDS
        if not getattr(settings, attr)
    ]
    if missing:
        raise AppError(
            501,
            "storage_provider_misconfigured",
            f"Missing S3 settings: {', '.join(missing)}.",
        )
    return S3StorageProvider(
        bucket=settings.s3_bucket,
        endpoint_url=settings.s3_endpoint_url,
        region=settings.s3_region or "auto",
        access_key_id=settings.s3_access_key_id,
        secret_access_key=settings.s3_secret_access_key,
    )


@lru_cache
def get_storage() -> StorageProvider:
    settings = get_settings()
    if settings.storage_provider == "local":
        return LocalStorageProvider(settings.media_root_path)
    if settings.storage_provider == "s3":
        return _build_s3(settings)
    raise AppError(
        501,
        "storage_provider_unavailable",
        "The configured storage provider is not available in this build. Use local or s3.",
    )
