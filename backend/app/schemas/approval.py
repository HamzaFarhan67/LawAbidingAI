"""Review queue, approval, version history and audit contracts."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import Field, field_validator

from app.schemas.common import APIModel
from app.schemas.timeline import (
    TimelineConflictRead,
    TimelineEventRead,
    TimelineInferenceRead,
    TimelineMediaRead,
    TimelineObservationRead,
    TimelineRelationshipRead,
)

# --- Timeline updates -------------------------------------------------------------------


class UpdateCounts(APIModel):
    new_events: int = 0
    observations: int = 0
    observations_attached: int = 0
    possible_matches: int = 0
    conflicts: int = 0
    corroborated: int = 0
    relationships: int = 0
    videos: int = 0
    media: int = 0


class UpdateSummaryRead(APIModel):
    id: str
    case_id: str
    originating_testimony_id: str
    witness_id: str | None = None
    witness_identifier: str | None = None
    status: str
    summary: str
    counts: UpdateCounts
    requires_correlation: bool
    created_by: str | None = None
    created_by_name: str | None = None
    created_at: datetime
    reviewed_by: str | None = None
    reviewed_by_name: str | None = None
    reviewed_at: datetime | None = None
    review_reason: str | None = None
    last_error: str | None = None
    version_id: str | None = None
    version_number: int | None = None


class UpdateEventRead(TimelineEventRead):
    time_label: str


class UpdateObservationRead(TimelineObservationRead):
    event_id: str


class UpdateRelationshipRead(TimelineRelationshipRead):
    source_event_title: str | None = None
    target_event_title: str | None = None
    source_references: list[dict[str, Any]] = []


class UpdateDetailRead(UpdateSummaryRead):
    blocking_update_ids: list[str] = []
    events: list[UpdateEventRead] = []
    observations: list[UpdateObservationRead] = []
    relationships: list[UpdateRelationshipRead] = []
    conflicts: list[TimelineConflictRead] = []
    inferences: list[TimelineInferenceRead] = []
    media: list[TimelineMediaRead] = []


class RejectRequest(APIModel):
    reason: str = Field(max_length=2000)

    @field_validator("reason")
    @classmethod
    def _require_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("A rejection reason is required.")
        return cleaned


# --- Versions --------------------------------------------------------------------------


class SnapshotCase(APIModel):
    id: str
    title: str
    description: str | None = None


class SnapshotWitness(APIModel):
    id: str
    identifier: str
    display_name: str | None = None


class SnapshotEvent(APIModel):
    id: str
    title: str
    summary: str
    actors: list[str] = []
    objects: list[str] = []
    action: str | None = None
    temporal_data: dict[str, Any] = {}
    location_data: dict[str, Any] = {}
    chronology_index: float | None = None
    time_label: str
    timeline_update_id: str | None = None


class SnapshotObservation(APIModel):
    id: str
    event_id: str
    witness_id: str
    witness_identifier: str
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


class SnapshotRelationship(APIModel):
    id: str
    source_event_id: str
    target_event_id: str
    relationship_type: str
    match_class: str | None = None
    confidence: str
    explanation: str


class SnapshotConflict(APIModel):
    id: str
    conflict_type: str
    description: str
    status: str
    related_event_ids: list[str] = []
    involved_witness_ids: list[str] = []
    excerpts: list[dict[str, Any]] = []


class SnapshotInference(APIModel):
    id: str
    kind: str
    label: str
    description: str
    related_event_ids: list[str] = []
    supporting_observation_ids: list[str] = []
    assumptions: list[str] = []
    confidence: str


class SnapshotMedia(APIModel):
    id: str
    testimony_id: str | None = None
    witness_id: str | None = None
    asset_type: str
    filename: str
    mime_type: str
    file_size: int
    presentation_approved: bool
    uploaded_at: datetime


class SnapshotCounts(APIModel):
    witnesses: int = 0
    events: int = 0
    observations: int = 0
    relationships: int = 0
    conflicts: int = 0
    inferences: int = 0
    media: int = 0
    videos: int = 0


class TimelineSnapshot(APIModel):
    """Approved graph data only. No transcripts, file bytes or storage paths."""

    schema_version: int = 1
    case: SnapshotCase
    witnesses: list[SnapshotWitness] = []
    events: list[SnapshotEvent] = []
    observations: list[SnapshotObservation] = []
    relationships: list[SnapshotRelationship] = []
    conflicts: list[SnapshotConflict] = []
    inferences: list[SnapshotInference] = []
    media: list[SnapshotMedia] = []
    counts: SnapshotCounts = SnapshotCounts()


class VersionSummaryRead(APIModel):
    id: str
    case_id: str
    version_number: int
    source_update_id: str | None = None
    approved_by: str | None = None
    approved_by_name: str | None = None
    approved_at: datetime
    change_summary: str
    counts: SnapshotCounts


class VersionDiff(APIModel):
    previous_version_number: int | None = None
    added: dict[str, list[str]] = {}
    counts_delta: dict[str, int] = {}


class VersionDetailRead(VersionSummaryRead):
    snapshot: TimelineSnapshot
    diff: VersionDiff


class ApprovalResponse(APIModel):
    update: UpdateSummaryRead
    version: VersionSummaryRead


class RejectionResponse(APIModel):
    update: UpdateSummaryRead
    recomputed_update_ids: list[str] = []


# --- Audit -----------------------------------------------------------------------------


class AuditEntryRead(APIModel):
    id: str
    action: str
    target_type: str
    target_id: str | None = None
    user_id: str | None = None
    actor_name: str | None = None
    metadata: dict[str, Any] = {}
    created_at: datetime
