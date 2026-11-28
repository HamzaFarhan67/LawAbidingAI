"""Storage provider selection."""

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.providers.storage.base import StorageProvider
from app.providers.storage.local import LocalStorageProvider


@lru_cache
def get_storage() -> StorageProvider:
    settings = get_settings()
    if settings.storage_provider == "local":
        return LocalStorageProvider(settings.media_root_path)
    raise AppError(
        501,
        "storage_provider_unavailable",
        "The configured storage provider is not available in this build. Use local storage.",
    )
