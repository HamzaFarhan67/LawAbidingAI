"""Timeline read models shared by the API and the frontend."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import computed_field

from app.schemas.common import APIModel


class TimelineCaseRead(APIModel):
    id: str
    title: str


class TimelineVersionRead(APIModel):
    number: int
    approved_at: datetime | None = None


class TimelineLaneRead(APIModel):
    witness_id: str
    identifier: str
    display_name: str | None = None


class TimelineEventRead(APIModel):
    id: str
    title: str
    summary: str
    actors: list[str] = []
    objects: list[str] = []
    action: str | None = None
    temporal_data: dict[str, Any] = {}
    location_data: dict[str, Any] = {}
    chronology_index: float | None = None
    approval_status: str


class TimelineObservationRead(APIModel):
    id: str
    witness_id: str
    witness_identifier: str
    witness_display_name: str | None = None
    testimony_id: str
    description: str
    excerpt: str
    certainty: str
    source_type: str
    actors: list[str] = []
    objects: list[str] = []
    action: str | None = None
    temporal_data: dict[str, Any] = {}
    spatial_data: dict[str, Any] = {}


class TimelineMediaRead(APIModel):
    id: str
    asset_type: str
    filename: str
    mime_type: str
    presentation_approved: bool
    uploaded_at: datetime

    @computed_field
    @property
    def content_url(self) -> str:
        return f"/api/media/{self.id}/content"


class TimelineConflictRead(APIModel):
    id: str
    conflict_type: str
    description: str
    status: str
    approval_status: str
    involved_observation_ids: list[str] = []
    involved_witness_ids: list[str] = []
    excerpts: list[dict[str, Any]] = []


class TimelineRelationshipRead(APIModel):
    id: str
    source_event_id: str
    target_event_id: str
    relationship_type: str
    match_class: str | None = None
    confidence: str
    explanation: str
    approval_status: str = "proposed"


class TimelineInferenceRead(APIModel):
    id: str
    kind: str
    label: str
    source_type: str = "ai_interpretation"
    description: str
    supporting_observation_ids: list[str] = []
    assumptions: list[str] = []
    confidence: str
    approval_status: str


class TimelineGroupRead(APIModel):
    chronology_index: float | None = None
    ordering: str
    time_label: str
    event: TimelineEventRead
    observations: list[TimelineObservationRead] = []
    media: list[TimelineMediaRead] = []
    conflicts: list[TimelineConflictRead] = []
    relationships: list[TimelineRelationshipRead] = []
    inferences: list[TimelineInferenceRead] = []
    has_video: bool = False
    has_conflict: bool = False
    corroborated: bool = False
    source_count: int = 0
    proposed: bool = False


class TimelineResponse(APIModel):
    case: TimelineCaseRead
    version: TimelineVersionRead | None = None
    proposed: bool = False
    presentation: bool = False
    view: str
    lanes: list[TimelineLaneRead] = []
    groups: list[TimelineGroupRead] = []


class EventSummaryRead(APIModel):
    id: str
    title: str
    summary: str
    actors: list[str] = []
    objects: list[str] = []
    action: str | None = None
    chronology_index: float | None = None
    approval_status: str
    created_at: datetime
