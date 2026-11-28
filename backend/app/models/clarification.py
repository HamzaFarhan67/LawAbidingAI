"""Scene-focused clarification questions and append-only answers."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import AnswerKind, QuestionStatus
from app.core.ids import new_id
from app.core.time import utcnow
from app.db.base import Base


class ClarificationQuestion(Base):
    __tablename__ = "clarification_questions"
    __table_args__ = (
        UniqueConstraint("testimony_id", "key", name="uq_clarification_questions_testimony_key"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    testimony_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("testimonies.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    key: Mapped[str] = mapped_column(String(80), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default=QuestionStatus.PENDING.value, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    answers: Mapped[list[ClarificationAnswer]] = relationship(
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="ClarificationAnswer.created_at",
    )


class ClarificationAnswer(Base):
    __tablename__ = "clarification_answers"
    __table_args__ = (
        UniqueConstraint("question_id", name="uq_clarification_answers_question"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    testimony_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("testimonies.id", ondelete="CASCADE"), index=True, nullable=False
    )
    question_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("clarification_questions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    answer_text: Mapped[str] = mapped_column(Text, nullable=False)
    answer_kind: Mapped[str] = mapped_column(
        String(16), default=AnswerKind.ANSWERED.value, nullable=False
    )
    answered_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    question: Mapped[ClarificationQuestion] = relationship(back_populates="answers")
