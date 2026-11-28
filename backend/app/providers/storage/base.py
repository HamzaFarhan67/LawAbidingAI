"""Storage provider contract."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class StorageObject:
    key: str
    size: int
    sha256: str


class StorageProvider(ABC):
    @abstractmethod
    def save(self, key: str, data: bytes) -> StorageObject:
        """Persist bytes at key. Must be atomic and must not expose the path."""

    @abstractmethod
    def read(self, key: str) -> bytes:
        """Return the stored bytes or raise a user-facing AppError."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Remove an object. Used only for orphan cleanup."""
