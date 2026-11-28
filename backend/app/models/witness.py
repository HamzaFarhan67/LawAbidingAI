"""Witness records, identified per case (W001, W002, ...)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.ids import new_id
from app.core.time import utcnow
from app.db.base import Base

if TYPE_CHECKING:
    from app.models.case import Case
    from app.models.testimony import Testimony


class Witness(Base):
    __tablename__ = "witnesses"
    __table_args__ = (
        UniqueConstraint("case_id", "identifier", name="uq_witnesses_case_identifier"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    identifier: Mapped[str] = mapped_column(String(16), nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    case: Mapped[Case] = relationship(back_populates="witnesses")
    testimonies: Mapped[list[Testimony]] = relationship(back_populates="witness")
