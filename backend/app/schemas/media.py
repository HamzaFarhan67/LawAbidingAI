"""Media schemas."""

from datetime import datetime
from typing import Any

from pydantic import computed_field

from app.schemas.common import APIModel


class MediaAssetRead(APIModel):
    id: str
    case_id: str
    witness_id: str | None
    testimony_id: str | None
    asset_type: str
    source_type: str
    filename: str
    mime_type: str
    file_size: int
    sha256: str
    asset_metadata: dict[str, Any] = {}
    presentation_approved: bool
    uploaded_at: datetime

    @computed_field
    @property
    def content_url(self) -> str:
        return f"/api/media/{self.id}/content"
