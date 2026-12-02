"""Video generation schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import Field, computed_field

from app.schemas.common import APIModel


class VideoGenerationRequest(APIModel):
    duration_seconds: int | None = Field(default=None, ge=1, le=30)


class VideoGenerationRead(APIModel):
    id: str
    testimony_id: str
    scene_specification_id: str
    status: str
    attempts: int
    max_attempts: int
    provider: str
    model: str
    parameters: dict[str, Any] = {}
    provider_job_id: str | None = None
    error_message: str | None = None
    output_asset_id: str | None = None
    job_id: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None

    @computed_field
    @property
    def content_url(self) -> str | None:
        if not self.output_asset_id:
            return None
        return f"/api/media/{self.output_asset_id}/content"
