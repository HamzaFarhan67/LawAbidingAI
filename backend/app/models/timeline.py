"""Proposed and approved timeline updates."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.enums import TimelineUpdateStatus
from app.core.ids import new_id
from app.core.time import utcnow
from app.db.base import Base
from app.models.mixins import TimestampMixin


class TimelineUpdate(Base, TimestampMixin):
    __tablename__ = "timeline_updates"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    originating_testimony_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("testimonies.id", ondelete="CASCADE"), index=True, nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(24), default=TimelineUpdateStatus.PENDING.value, nullable=False
    )
    input_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    proposed_changes: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    requires_correlation: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    review_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)


class TimelineVersion(Base):
    """An approved, numbered snapshot of a case timeline. Never edited after creation."""

    __tablename__ = "timeline_versions"
    __table_args__ = (
        UniqueConstraint("case_id", "version_number", name="uq_timeline_versions_case_number"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    source_update_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("timeline_updates.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    approved_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    change_summary: Mapped[str] = mapped_column(Text, default="", server_default="", nullable=False)
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
