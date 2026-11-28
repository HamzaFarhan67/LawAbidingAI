"""Cases and case-level membership."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import CaseStatus, Role
from app.core.ids import new_id
from app.db.base import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.media_asset import MediaAsset
    from app.models.testimony import Testimony
    from app.models.user import User
    from app.models.witness import Witness


class Case(Base, TimestampMixin):
    __tablename__ = "cases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default=CaseStatus.ACTIVE.value, nullable=False
    )
    created_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    memberships: Mapped[list[CaseMembership]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    witnesses: Mapped[list[Witness]] = relationship(
        back_populates="case", cascade="all, delete-orphan", order_by="Witness.identifier"
    )
    testimonies: Mapped[list[Testimony]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    media_assets: Mapped[list[MediaAsset]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )


class CaseMembership(Base):
    __tablename__ = "case_memberships"
    __table_args__ = (UniqueConstraint("case_id", "user_id", name="uq_case_memberships_case_user"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(24), default=Role.VIEWER.value, nullable=False)
    permissions: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    case: Mapped[Case] = relationship(back_populates="memberships")
    user: Mapped[User] = relationship(back_populates="memberships")
