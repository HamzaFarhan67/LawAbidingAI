"""Speech-to-text provider contract."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


class SpeechProviderError(RuntimeError):
    """A provider-level failure that should surface as a failed job, not a crash."""


@dataclass(frozen=True)
class SpeechRequest:
    audio: bytes
    mime_type: str
    filename: str
    scenario_key: str | None = None
    witness_identifier: str | None = None
    language: str | None = None


@dataclass(frozen=True)
class SpeechResult:
    text: str
    provider: str
    model: str
    language: str | None = None
    duration_seconds: float | None = None


class SpeechProvider(ABC):
    name: str = "base"
    model: str = ""

    @abstractmethod
    def transcribe(self, request: SpeechRequest) -> SpeechResult:
        """Return a transcript or raise SpeechProviderError."""
