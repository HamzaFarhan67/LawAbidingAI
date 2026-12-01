"""Timeline events, observations and relationships."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import ApprovalStatus
from app.core.ids import new_id
from app.core.time import utcnow
from app.db.base import Base
from app.models.mixins import TimestampMixin


class Event(Base, TimestampMixin):
    __tablename__ = "events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    timeline_update_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("timeline_updates.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    actors: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    objects: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    action: Mapped[str | None] = mapped_column(String(500), nullable=True)
    temporal_data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    location_data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    chronology_index: Mapped[float | None] = mapped_column(Float, nullable=True)
    approval_status: Mapped[str] = mapped_column(
        String(24), default=ApprovalStatus.PROPOSED.value, nullable=False
    )

    observations: Mapped[list[Observation]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )


class Observation(Base):
    __tablename__ = "observations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    event_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("events.id", ondelete="CASCADE"), index=True, nullable=False
    )
    testimony_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("testimonies.id", ondelete="CASCADE"), index=True, nullable=False
    )
    witness_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("witnesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    source_excerpt: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(String(48), nullable=False)
    certainty: Mapped[str] = mapped_column(String(24), nullable=False)
    actors: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    objects: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    action: Mapped[str | None] = mapped_column(String(500), nullable=True)
    temporal_data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    spatial_data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    approval_status: Mapped[str] = mapped_column(
        String(24), default=ApprovalStatus.PROPOSED.value, nullable=False
    )
    timeline_update_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("timeline_updates.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    event: Mapped[Event] = relationship(back_populates="observations")


class EventRelationship(Base):
    __tablename__ = "event_relationships"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    source_event_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("events.id", ondelete="CASCADE"), index=True, nullable=False
    )
    target_event_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("events.id", ondelete="CASCADE"), index=True, nullable=False
    )
    relationship_type: Mapped[str] = mapped_column(String(32), nullable=False)
    match_class: Mapped[str | None] = mapped_column(String(32), nullable=True)
    confidence: Mapped[str] = mapped_column(String(24), default="inferred", nullable=False)
    explanation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_references: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, default=list, nullable=False
    )
    upstream_update_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    approval_status: Mapped[str] = mapped_column(
        String(24), default=ApprovalStatus.PROPOSED.value, nullable=False
    )
    timeline_update_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("timeline_updates.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class Conflict(Base):
    __tablename__ = "conflicts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    related_event_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    involved_observation_ids: Mapped[list[str]] = mapped_column(
        JSON, default=list, nullable=False
    )
    involved_witness_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    excerpts: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    conflict_type: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="detected", nullable=False)
    approval_status: Mapped[str] = mapped_column(
        String(24), default=ApprovalStatus.PROPOSED.value, nullable=False
    )
    upstream_update_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    timeline_update_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("timeline_updates.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
