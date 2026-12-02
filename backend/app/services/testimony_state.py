"""Centralised testimony processing-status transitions."""

from __future__ import annotations

from app.core.enums import ProcessingStatus
from app.core.errors import AppError
from app.models.testimony import Testimony

_ALLOWED: dict[str, set[str]] = {
    ProcessingStatus.DRAFT.value: {
        ProcessingStatus.UPLOADED.value,
        ProcessingStatus.TRANSCRIBED.value,
    },
    ProcessingStatus.UPLOADED.value: {
        ProcessingStatus.TRANSCRIBING.value,
        ProcessingStatus.TRANSCRIBED.value,
    },
    ProcessingStatus.TRANSCRIBING.value: {
        ProcessingStatus.TRANSCRIBED.value,
        ProcessingStatus.TRANSCRIPTION_FAILED.value,
    },
    ProcessingStatus.TRANSCRIPTION_FAILED.value: {
        ProcessingStatus.TRANSCRIBING.value,
    },
    ProcessingStatus.TRANSCRIBED.value: {
        ProcessingStatus.ANALYSING.value,
    },
    ProcessingStatus.ANALYSING.value: {
        ProcessingStatus.ANALYSED.value,
        ProcessingStatus.AWAITING_CLARIFICATION.value,
        ProcessingStatus.ANALYSIS_FAILED.value,
    },
    ProcessingStatus.ANALYSIS_FAILED.value: {
        ProcessingStatus.ANALYSING.value,
    },
    ProcessingStatus.ANALYSED.value: {
        ProcessingStatus.ANALYSING.value,
        ProcessingStatus.READY_FOR_GENERATION.value,
    },
    ProcessingStatus.AWAITING_CLARIFICATION.value: {
        ProcessingStatus.AWAITING_CLARIFICATION.value,
        ProcessingStatus.ANALYSED.value,
        ProcessingStatus.ANALYSING.value,
    },
    ProcessingStatus.READY_FOR_GENERATION.value: {
        ProcessingStatus.GENERATING.value,
        ProcessingStatus.ANALYSING.value,
    },
    ProcessingStatus.GENERATING.value: {
        ProcessingStatus.COMPLETED.value,
        ProcessingStatus.GENERATION_FAILED.value,
    },
    ProcessingStatus.GENERATION_FAILED.value: {
        ProcessingStatus.GENERATING.value,
        ProcessingStatus.READY_FOR_GENERATION.value,
        ProcessingStatus.ANALYSING.value,
    },
    ProcessingStatus.COMPLETED.value: {
        ProcessingStatus.GENERATING.value,
        ProcessingStatus.READY_FOR_GENERATION.value,
        ProcessingStatus.ANALYSING.value,
    },
}


def can_transition(current: str, target: str) -> bool:
    return current == target or target in _ALLOWED.get(current, set())


def transition(testimony: Testimony, target: str) -> None:
    current = testimony.processing_status
    if current == target:
        return
    if not can_transition(current, target):
        raise AppError(
            409,
            "invalid_status_transition",
            f"Cannot move the testimony from '{current}' to '{target}'.",
        )
    testimony.processing_status = target
