"""Witness comparison read models."""

from __future__ import annotations

from typing import Any, Literal

from app.schemas.common import APIModel


class ComparisonWitness(APIModel):
    id: str
    identifier: str
    display_name: str | None = None


class ComparisonCell(APIModel):
    witness_id: str
    witness_identifier: str
    state: Literal["observed", "not_observed"] = "not_observed"
    observation_id: str | None = None
    description: str | None = None
    excerpt: str | None = None
    certainty: str | None = None
    source_type: str | None = None


class ComparisonConflict(APIModel):
    id: str
    conflict_type: str
    description: str
    witness_ids: list[str] = []
    excerpts: list[dict[str, Any]] = []


class ComparisonRow(APIModel):
    event_id: str
    title: str
    summary: str
    time_label: str
    ordering: str
    chronology_index: float | None = None
    proposed: bool = False
    possible_match: bool = False
    possible_match_event_id: str | None = None
    observations: list[ComparisonCell] = []
    conflicts: list[ComparisonConflict] = []
    corroborated: bool = False
    inferences: list[dict[str, Any]] = []


class ComparisonResponse(APIModel):
    case_id: str
    case_title: str
    witnesses: list[ComparisonWitness] = []
    rows: list[ComparisonRow] = []
    include_proposed: bool = False
