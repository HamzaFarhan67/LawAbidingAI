"""Proposed AI inferences and corroboration classifications."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.enums import ApprovalStatus
from app.core.ids import new_id
from app.core.time import utcnow
from app.db.base import Base


class Inference(Base):
    __tablename__ = "inferences"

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
    kind: Mapped[str] = mapped_column(
        String(32), default="inference", nullable=False
    )
    label: Mapped[str] = mapped_column(
        String(64), default="AI inference", nullable=False
    )
    source_type: Mapped[str] = mapped_column(
        String(48), default="ai_interpretation", nullable=False
    )
    related_event_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_observation_ids: Mapped[list[str]] = mapped_column(
        JSON, default=list, nullable=False
    )
    assumptions: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    confidence: Mapped[str] = mapped_column(String(24), default="inferred", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="detected", nullable=False)
    approval_status: Mapped[str] = mapped_column(
        String(24), default=ApprovalStatus.PROPOSED.value, nullable=False
    )
    upstream_update_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
