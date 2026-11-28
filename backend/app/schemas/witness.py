"""Witness schemas."""

from datetime import datetime

from pydantic import Field, field_validator

from app.schemas.common import APIModel


class WitnessCreate(APIModel):
    display_name: str | None = Field(default=None, max_length=120)

    @field_validator("display_name")
    @classmethod
    def _blank_to_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class WitnessRead(APIModel):
    id: str
    case_id: str
    identifier: str
    display_name: str | None
    created_at: datetime
    testimony_count: int = 0
