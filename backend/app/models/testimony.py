"""Testimony records and immutable transcript versions."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import ProcessingStatus, TranscriptStatus
from app.core.ids import new_id
from app.core.time import utcnow
from app.db.base import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.case import Case
    from app.models.media_asset import MediaAsset
    from app.models.witness import Witness


class Testimony(Base, TimestampMixin):
    __tablename__ = "testimonies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    witness_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("witnesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    # Intentionally not a foreign key: media_assets also references testimonies, and the
    # circular constraint complicates SQLite migrations. The service enforces the link.
    original_audio_asset_id: Mapped[str | None] = mapped_column(
        String(36), index=True, nullable=True
    )
    # Immutable original transcript. Corrections live in transcript_versions.
    transcript: Mapped[str | None] = mapped_column(Text, nullable=True)
    transcript_status: Mapped[str] = mapped_column(
        String(32), default=TranscriptStatus.PENDING.value, nullable=False
    )
    transcript_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    processing_status: Mapped[str] = mapped_column(
        String(32), default=ProcessingStatus.DRAFT.value, nullable=False
    )
    # Demo/mock fixture selector. Not shown as evidence; used by mock providers only.
    scenario_key: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    case: Mapped[Case] = relationship(back_populates="testimonies")
    witness: Mapped[Witness] = relationship(back_populates="testimonies")
    transcript_versions: Mapped[list[TranscriptVersion]] = relationship(
        back_populates="testimony",
        cascade="all, delete-orphan",
        order_by="TranscriptVersion.version",
    )
    media_assets: Mapped[list[MediaAsset]] = relationship(
        back_populates="testimony",
        foreign_keys="MediaAsset.testimony_id",
    )


class TranscriptVersion(Base):
    __tablename__ = "transcript_versions"
    __table_args__ = (
        UniqueConstraint(
            "testimony_id", "version", name="uq_transcript_versions_testimony_version"
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    testimony_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("testimonies.id", ondelete="CASCADE"), index=True, nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    is_original: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    testimony: Mapped[Testimony] = relationship(back_populates="transcript_versions")
