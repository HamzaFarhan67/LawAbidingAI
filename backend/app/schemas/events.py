"""Validated event extraction contracts."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field, field_validator, model_validator

from app.core.enums import Certainty, SourceType
from app.schemas.common import APIModel

TemporalKind = Literal["exact", "approximate", "range", "relative", "unknown"]
TemporalPrecision = Literal["minute", "hour", "day", "none"]


class EventTemporalData(APIModel):
    kind: TemporalKind = "unknown"
    label: str | None = Field(default=None, max_length=240)
    start: datetime | None = None
    end: datetime | None = None
    precision: TemporalPrecision | None = None
    confidence: Certainty = Certainty.UNKNOWN

    @field_validator("label")
    @classmethod
    def _clean_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ExtractedEvent(APIModel):
    sequence: int = Field(ge=1)
    title: str = Field(min_length=1, max_length=240)
    summary: str = Field(min_length=1, max_length=2000)
    actors: list[str] = Field(default_factory=list)
    objects: list[str] = Field(default_factory=list)
    action: str = Field(min_length=1, max_length=500)
    location: str | None = Field(default=None, max_length=500)
    temporal_data: EventTemporalData = Field(default_factory=EventTemporalData)
    spatial_data: str | None = Field(default=None, max_length=1000)
    excerpt: str = Field(min_length=1, max_length=4000)
    certainty: Certainty = Certainty.EXPLICIT
    source_type: SourceType = SourceType.ORIGINAL_TESTIMONY

    @field_validator("title", "summary", "action", "excerpt")
    @classmethod
    def _strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Event text cannot be blank.")
        return cleaned

    @field_validator("actors", "objects")
    @classmethod
    def _clean_list(cls, value: list[str]) -> list[str]:
        return [item.strip() for item in value if item and item.strip()]

    @model_validator(mode="after")
    def _excerpt_rule(self) -> ExtractedEvent:
        if (
            self.certainty == Certainty.EXPLICIT
            and self.source_type == SourceType.ORIGINAL_TESTIMONY
            and not self.excerpt.strip()
        ):
            raise ValueError("An explicit testimony event requires an excerpt.")
        return self


class ExtractedEvents(APIModel):
    events: list[ExtractedEvent] = Field(default_factory=list)

    @model_validator(mode="after")
    def _unique_sequences(self) -> ExtractedEvents:
        sequences = [event.sequence for event in self.events]
        if len(sequences) != len(set(sequences)):
            raise ValueError("Event sequences must be unique.")
        self.events.sort(key=lambda event: event.sequence)
        return self
