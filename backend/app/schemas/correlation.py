"""Validated correlation and conflict contracts."""

from __future__ import annotations

from typing import Literal

from pydantic import Field, field_validator

from app.core.enums import ConflictType
from app.schemas.common import APIModel

MatchClass = Literal["strong_match", "possible_match", "ambiguous_match", "no_match"]


class CorrelationPairDecision(APIModel):
    source_event_id: str
    candidate_event_id: str
    match_class: MatchClass
    explanation: str = Field(min_length=1, max_length=2000)
    signals: dict[str, float | str | bool] = Field(default_factory=dict)

    @field_validator("explanation")
    @classmethod
    def _strip_explanation(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("A correlation decision needs an explanation.")
        return cleaned


class CorrelationDecisions(APIModel):
    decisions: list[CorrelationPairDecision] = Field(default_factory=list)


class ConflictFinding(APIModel):
    source_event_id: str
    candidate_event_id: str
    conflict_type: ConflictType
    description: str = Field(min_length=1, max_length=2000)
    source_observation_id: str | None = None
    candidate_observation_id: str | None = None
    source_excerpt: str = ""
    candidate_excerpt: str = ""

    @field_validator("description")
    @classmethod
    def _strip_description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("A conflict needs a neutral description.")
        return cleaned


class ConflictFindings(APIModel):
    conflicts: list[ConflictFinding] = Field(default_factory=list)
