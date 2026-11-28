"""Local disk storage. Files live outside the web root and are served by the API."""

import hashlib
import os
from pathlib import Path

from app.core.errors import AppError
from app.providers.storage.base import StorageObject, StorageProvider


class LocalStorageProvider(StorageProvider):
    def __init__(self, root: Path) -> None:
        self.root = root.expanduser().resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _resolve(self, key: str) -> Path:
        candidate = (self.root / key).resolve()
        if candidate != self.root and self.root not in candidate.parents:
            raise AppError(400, "invalid_storage_key", "Invalid storage key.")
        return candidate

    def save(self, key: str, data: bytes) -> StorageObject:
        destination = self._resolve(key)
        destination.parent.mkdir(parents=True, exist_ok=True)
        temporary = destination.with_suffix(destination.suffix + ".tmp")
        temporary.write_bytes(data)
        os.replace(temporary, destination)
        return StorageObject(
            key=key,
            size=len(data),
            sha256=hashlib.sha256(data).hexdigest(),
        )

    def read(self, key: str) -> bytes:
        path = self._resolve(key)
        if not path.is_file():
            raise AppError(404, "media_file_missing", "The stored media file is missing.")
        return path.read_bytes()

    def delete(self, key: str) -> None:
        path = self._resolve(key)
        if path.is_file():
            path.unlink()
