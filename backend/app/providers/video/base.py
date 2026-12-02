"""Video provider contract.

Providers may be asynchronous; the worker submits, polls and fetches. Business logic never
depends on a specific vendor.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


class VideoProviderError(RuntimeError):
    """A provider-level failure that should surface as a failed generation."""


ILLUSTRATIVE_CAPTION = "Illustrative visualisation — not actual footage"


@dataclass(frozen=True)
class VideoCapabilities:
    text_to_video: bool
    image_conditioned: bool
    multiple_references: bool
    async_polling: bool


@dataclass(frozen=True)
class VideoReferenceImage:
    data: bytes
    mime_type: str
    filename: str
    usage_role: str


@dataclass(frozen=True)
class VideoRequest:
    witness_identifier: str
    title: str
    summary: str
    setting: str
    actions: list[str] = field(default_factory=list)
    entities: list[str] = field(default_factory=list)
    spatial: list[str] = field(default_factory=list)
    temporal: list[str] = field(default_factory=list)
    uncertainties: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    dialogue: list[str] = field(default_factory=list)
    reference_images: list[VideoReferenceImage] = field(default_factory=list)
    scenario_key: str | None = None
    parameters: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class VideoJob:
    job_ref: str
    status: str
    progress: int | None = None
    error: str | None = None


class VideoProvider(ABC):
    name: str = "base"
    model: str = ""
    poll_interval_seconds: float = 1.0
    max_wait_seconds: float = 60.0

    @abstractmethod
    def capabilities(self) -> VideoCapabilities:
        """Declare what this provider supports."""

    @abstractmethod
    def submit(self, request: VideoRequest) -> str:
        """Start a generation and return a provider job reference."""

    @abstractmethod
    def poll(self, job_ref: str) -> VideoJob:
        """Return the current status of a provider job."""

    @abstractmethod
    def fetch(self, job_ref: str) -> bytes:
        """Return the completed MP4 bytes."""
