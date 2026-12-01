"""Scene-focused clarification: question filtering, one-at-a-time answers, state."""

from __future__ import annotations

import logging
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.enums import AnswerKind, ProcessingStatus, QuestionStatus
from app.core.errors import AppError
from app.core.permissions import TestimonyAccess
from app.models.clarification import ClarificationAnswer, ClarificationQuestion
from app.models.testimony import Testimony
from app.providers.llm.base import AnswerContext
from app.schemas.ai import ClarificationPlan
from app.schemas.processing import (
    ClarificationAnswerRead,
    ClarificationQuestionRead,
    ClarificationRespond,
    ClarificationStateRead,
)
from app.services import audit_service, testimony_state

logger = logging.getLogger(__name__)

FORBIDDEN_PATTERNS = re.compile(
    r"\b("
    r"motive|why did|why do|truth|truthful|lying|lie|liar|honest|guilt|guilty|"
    r"credib\w*|legal|illegal|crime|criminal|prove|proof|believes?|deserves?"
    r")\b",
    re.IGNORECASE,
)

UNKNOWN_PATTERNS = re.compile(
    r"\b("
    r"i (do not|don't) (remember|know)|"
    r"do not remember|don't remember|"
    r"not sure|unsure|no idea|"
    r"did not see|didn't see|could not see|couldn't see|"
    r"prefer not to (answer|say)"
    r")\b",
    re.IGNORECASE,
)


def is_forbidden_question(text: str) -> bool:
    return bool(FORBIDDEN_PATTERNS.search(text))


def is_unknown_answer(text: str) -> bool:
    return bool(UNKNOWN_PATTERNS.search(text))


def questions_for(db: Session, testimony_id: str) -> list[ClarificationQuestion]:
    return list(
        db.scalars(
            select(ClarificationQuestion)
            .where(ClarificationQuestion.testimony_id == testimony_id)
            .order_by(ClarificationQuestion.sequence)
        ).all()
    )


def answered_contexts(db: Session, testimony_id: str) -> list[AnswerContext]:
    contexts: list[AnswerContext] = []
    for question in questions_for(db, testimony_id):
        if not question.answers:
            continue
        answer = question.answers[-1]
        contexts.append(
            AnswerContext(
                key=question.key,
                question=question.text,
                answer=answer.answer_text,
                answer_kind=answer.answer_kind,
            )
        )
    return contexts


def create_questions(
    db: Session, testimony: Testimony, plan: ClarificationPlan
) -> tuple[int, int]:
    """Create new questions up to the cap. Returns (created, filtered)."""
    existing = questions_for(db, testimony.id)
    existing_keys = {question.key for question in existing}
    sequence = max((question.sequence for question in existing), default=0)
    slots = get_settings().max_clarification_questions - len(existing)
    created = 0
    filtered = 0

    for proposed in plan.questions:
        if slots <= 0:
            break
        if proposed.key in existing_keys:
            continue
        if is_forbidden_question(proposed.text):
            filtered += 1
            logger.info(
                "Dropped forbidden clarification question",
                extra={"testimony_id": testimony.id, "question_key": proposed.key},
            )
            continue
        sequence += 1
        db.add(
            ClarificationQuestion(
                case_id=testimony.case_id,
                testimony_id=testimony.id,
                sequence=sequence,
                key=proposed.key,
                text=proposed.text,
                status=QuestionStatus.PENDING.value,
            )
        )
        existing_keys.add(proposed.key)
        created += 1
        slots -= 1

    return created, filtered


def _to_question_read(question: ClarificationQuestion) -> ClarificationQuestionRead:
    latest_answer = question.answers[-1] if question.answers else None
    return ClarificationQuestionRead(
        id=question.id,
        sequence=question.sequence,
        key=question.key,
        text=question.text,
        status=question.status,
        answer=(
            ClarificationAnswerRead.model_validate(latest_answer)
            if latest_answer is not None
            else None
        ),
    )


def state_for(db: Session, testimony_id: str) -> ClarificationStateRead:
    questions = questions_for(db, testimony_id)
    reads = [_to_question_read(question) for question in questions]
    pending = [read for read in reads if read.status == QuestionStatus.PENDING.value]
    answered = [read for read in reads if read.status == QuestionStatus.ANSWERED.value]
    status = "not_planned"
    if questions:
        status = "awaiting" if pending else "complete"
    return ClarificationStateRead(
        testimony_id=testimony_id,
        status=status,
        answered_count=len(answered),
        total_count=len(reads),
        current_question=pending[0] if pending else None,
        questions=reads,
    )


def respond(
    db: Session, access: TestimonyAccess, payload: ClarificationRespond
) -> ClarificationStateRead:
    testimony = access.testimony
    questions = questions_for(db, testimony.id)
    if not questions:
        raise AppError(
            409,
            "clarification_not_started",
            "Analyse the testimony before answering clarification questions.",
        )

    question: ClarificationQuestion | None = None
    if payload.question_id:
        question = next((item for item in questions if item.id == payload.question_id), None)
        if question is None:
            raise AppError(404, "question_not_found", "Clarification question not found.")
    else:
        question = next(
            (item for item in questions if item.status == QuestionStatus.PENDING.value),
            None,
        )
        if question is None:
            raise AppError(409, "clarification_complete", "No clarification questions remain.")

    if question.status != QuestionStatus.PENDING.value:
        raise AppError(409, "already_answered", "This question has already been answered.")

    answer_kind = (
        AnswerKind.UNKNOWN.value if is_unknown_answer(payload.answer) else AnswerKind.ANSWERED.value
    )
    db.add(
        ClarificationAnswer(
            case_id=testimony.case_id,
            testimony_id=testimony.id,
            question_id=question.id,
            answer_text=payload.answer,
            answer_kind=answer_kind,
            answered_by=access.case_access.user.id,
        )
    )
    question.status = QuestionStatus.ANSWERED.value
    db.flush()

    remaining = [item for item in questions if item.status == QuestionStatus.PENDING.value]
    if not remaining:
        testimony_state.transition(testimony, ProcessingStatus.READY_FOR_GENERATION.value)

    audit_service.record(
        db,
        action="clarification.answered",
        target_type="testimony",
        target_id=testimony.id,
        case_id=testimony.case_id,
        user_id=access.case_access.user.id,
        metadata={"question_key": question.key, "answer_kind": answer_kind},
    )
    db.commit()
    return state_for(db, testimony.id)
