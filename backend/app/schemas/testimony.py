"""Testimony and transcript schemas."""

from datetime import datetime

from pydantic import Field, field_validator

from app.schemas.common import APIModel


class TestimonyCreate(APIModel):
    transcript: str | None = Field(default=None, max_length=100_000)
    scenario_key: str | None = Field(default=None, max_length=64)

    @field_validator("transcript")
    @classmethod
    def _clean_transcript(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("scenario_key")
    @classmethod
    def _clean_scenario_key(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not all(character.isalnum() or character in {"-", "_"} for character in cleaned):
            raise ValueError("Scenario keys may contain letters, digits, '-' and '_'.")
        return cleaned


class TranscriptCorrectionCreate(APIModel):
    text: str = Field(min_length=1, max_length=100_000)

    @field_validator("text")
    @classmethod
    def _clean_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Correction text cannot be blank.")
        return cleaned


class TranscriptVersionRead(APIModel):
    id: str
    version: int
    text: str
    is_original: bool
    created_at: datetime


class TestimonyRead(APIModel):
    id: str
    case_id: str
    witness_id: str
    witness_identifier: str | None = None
    original_audio_asset_id: str | None
    transcript_status: str
    transcript_version: int
    processing_status: str
    scenario_key: str | None = None
    submitted_at: datetime
    created_at: datetime
    updated_at: datetime
    error_message: str | None = None

    # `transcript` is the immutable original. `effective_transcript` is the latest version.
    transcript: str | None = None
    original_transcript: str | None = None
    effective_transcript: str | None = None


class TestimonyDetail(TestimonyRead):
    transcript_versions: list[TranscriptVersionRead] = []
