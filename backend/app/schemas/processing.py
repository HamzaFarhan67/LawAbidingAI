"""Schemas for background jobs, analysis, clarification and scene specifications."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import Field, field_validator

from app.schemas.ai import ImageAnalysis, SceneSpecification, TestimonyAnalysis
from app.schemas.common import APIModel


class JobRead(APIModel):
    id: str
    testimony_id: str | None = None
    job_type: str
    status: str
    attempts: int
    max_attempts: int
    error_code: str | None = None
    error_message: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None


class ImageAnalysisRead(APIModel):
    asset_id: str
    usage_role: str
    filename: str | None = None
    analysis: ImageAnalysis


class AnalysisRead(APIModel):
    id: str
    testimony_id: str
    scene_ready: bool
    analysis: TestimonyAnalysis
    image_analyses: list[ImageAnalysisRead] = Field(default_factory=list)
    provider_metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class ClarificationAnswerRead(APIModel):
    id: str
    question_id: str
    answer_text: str
    answer_kind: str
    created_at: datetime


class ClarificationQuestionRead(APIModel):
    id: str
    sequence: int
    key: str
    text: str
    status: str
    answer: ClarificationAnswerRead | None = None


class ClarificationStateRead(APIModel):
    testimony_id: str
    status: str
    answered_count: int
    total_count: int
    current_question: ClarificationQuestionRead | None = None
    questions: list[ClarificationQuestionRead] = Field(default_factory=list)


class ClarificationRespond(APIModel):
    answer: str = Field(min_length=1, max_length=2000)
    question_id: str | None = None

    @field_validator("answer")
    @classmethod
    def _clean_answer(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("An answer is required.")
        return cleaned


class SceneSpecificationRead(APIModel):
    id: str
    testimony_id: str
    version: int
    specification: SceneSpecification
    source_references: list[dict[str, Any]] = Field(default_factory=list)
    provider_metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
