"""Deterministic multi-signal features used by event correlation.

The provider may propose a match class, but these features are always computed and the
guardrails are always applied. Text similarity alone is never sufficient.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

_WORD = re.compile(r"[a-z0-9']+")

_STOPWORDS = {
    "a",
    "an",
    "the",
    "and",
    "or",
    "of",
    "to",
    "in",
    "on",
    "at",
    "for",
    "with",
    "from",
    "by",
    "near",
    "outside",
    "inside",
    "then",
    "after",
    "before",
    "while",
    "was",
    "were",
    "is",
    "are",
    "had",
    "has",
    "he",
    "she",
    "they",
    "it",
    "his",
    "her",
    "their",
    "him",
    "them",
    "one",
    "other",
    "first",
    "second",
}

_VERB_GROUPS: dict[str, set[str]] = {
    "verbal": {
        "argue",
        "argued",
        "argument",
        "shout",
        "shouted",
        "shouting",
        "yell",
        "yelled",
    },
    "contact": {
        "hit",
        "hits",
        "struck",
        "strike",
        "punch",
        "punched",
        "push",
        "pushed",
        "shove",
        "shoved",
    },
    "arrival": {
        "arrive",
        "arrived",
        "approach",
        "approached",
        "pull",
        "pulled",
        "stop",
        "stopped",
    },
    "departure": {
        "leave",
        "left",
        "depart",
        "departed",
        "run",
        "ran",
        "walk",
        "walked",
        "flee",
        "fled",
    },
    "enter": {"enter", "entered", "get", "got", "in", "into"},
    "exit": {"exit", "exited", "out", "leave", "left"},
}

_OPPOSITE_PAIRS: tuple[tuple[str, str], ...] = (
    ("enter", "exit"),
    ("arrival", "departure"),
)

_DIRECTIONS = {"north", "south", "east", "west"}


def _words(text: str | None) -> list[str]:
    if not text:
        return []
    return [word for word in _WORD.findall(text.lower()) if word not in _STOPWORDS]


def _stem(word: str) -> str:
    if len(word) > 4 and word.endswith("ed"):
        return word[:-2]
    if len(word) > 3 and word.endswith("s"):
        return word[:-1]
    return word


def _token_set(text: str | None) -> set[str]:
    return {_stem(word) for word in _words(text)}


def _jaccard(left: set[str], right: set[str]) -> float:
    if not left or not right:
        return 0.0
    return len(left & right) / len(left | right)


def _list_overlap(left: list[str], right: list[str]) -> float:
    return _jaccard(_token_set(" ".join(left)), _token_set(" ".join(right)))


def verb_groups(text: str | None) -> set[str]:
    tokens = set(_words(text))
    groups = set()
    for group, words in _VERB_GROUPS.items():
        if tokens & words:
            groups.add(group)
    return groups


def action_similarity(left: str | None, right: str | None) -> float:
    if not left or not right:
        return 0.0
    left_tokens = _token_set(left)
    right_tokens = _token_set(right)
    token_score = _jaccard(left_tokens, right_tokens)
    left_groups = verb_groups(left)
    right_groups = verb_groups(right)
    group_score = 1.0 if left_groups & right_groups else 0.0
    if opposite_actions(left, right):
        group_score = 0.0
    return round(max(token_score, group_score * 0.9), 4)


def opposite_actions(left: str | None, right: str | None) -> bool:
    left_groups = verb_groups(left)
    right_groups = verb_groups(right)
    for first, second in _OPPOSITE_PAIRS:
        if (first in left_groups and second in right_groups) or (
            second in left_groups and first in right_groups
        ):
            return True
    return False


def directions(text: str | None) -> set[str]:
    return {word for word in _words(text) if word in _DIRECTIONS}


@dataclass
class FeatureSet:
    actor_overlap: float = 0.0
    object_overlap: float = 0.0
    action_similarity: float = 0.0
    location_overlap: float = 0.0
    temporal_compatibility: str = "unknown"
    context_overlap: float = 0.0
    opposite_actions: bool = False
    source_directions: list[str] = field(default_factory=list)
    candidate_directions: list[str] = field(default_factory=list)

    @property
    def score(self) -> float:
        temporal_score = {
            "compatible": 1.0,
            "described_order": 0.75,
            "unknown": 0.4,
            "conflicting": 0.0,
        }.get(self.temporal_compatibility, 0.4)
        return round(
            (self.action_similarity * 0.3)
            + (self.actor_overlap * 0.25)
            + (self.object_overlap * 0.15)
            + (self.location_overlap * 0.15)
            + (temporal_score * 0.1)
            + (self.context_overlap * 0.05),
            4,
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "actor_overlap": self.actor_overlap,
            "object_overlap": self.object_overlap,
            "action_similarity": self.action_similarity,
            "location_overlap": self.location_overlap,
            "temporal_compatibility": self.temporal_compatibility,
            "context_overlap": self.context_overlap,
            "opposite_actions": self.opposite_actions,
            "score": self.score,
        }


def temporal_compatibility(
    left: dict[str, Any] | None, right: dict[str, Any] | None
) -> str:
    left = left or {}
    right = right or {}
    left_kind = str(left.get("kind", "unknown"))
    right_kind = str(right.get("kind", "unknown"))
    if left_kind == "unknown" and right_kind == "unknown":
        return "unknown"
    left_start = left.get("start")
    right_start = right.get("start")
    if left_start and right_start:
        if str(left_start) == str(right_start):
            return "compatible"
        return "conflicting"
    if left_kind == "relative" or right_kind == "relative":
        return "described_order"
    return "unknown"


def build_features(
    source: dict[str, Any],
    candidate: dict[str, Any],
    *,
    source_context: str = "",
    candidate_context: str = "",
) -> FeatureSet:
    source_action = source.get("action") or source.get("title") or ""
    candidate_action = candidate.get("action") or candidate.get("title") or ""
    source_text = " ".join(
        [str(source.get("title", "")), str(source.get("summary", "")), source_action]
    )
    candidate_text = " ".join(
        [str(candidate.get("title", "")), str(candidate.get("summary", "")), candidate_action]
    )
    return FeatureSet(
        actor_overlap=_list_overlap(
            list(source.get("actors") or []), list(candidate.get("actors") or [])
        ),
        object_overlap=_list_overlap(
            list(source.get("objects") or []), list(candidate.get("objects") or [])
        ),
        action_similarity=action_similarity(source_action, candidate_action),
        location_overlap=_jaccard(
            _token_set(str(source.get("location") or source.get("location_data") or "")),
            _token_set(str(candidate.get("location") or candidate.get("location_data") or "")),
        ),
        temporal_compatibility=temporal_compatibility(
            source.get("temporal_data"), candidate.get("temporal_data")
        ),
        context_overlap=_jaccard(
            _token_set(source_context), _token_set(candidate_context)
        ),
        opposite_actions=opposite_actions(source_action, candidate_action),
        source_directions=sorted(directions(source_text)),
        candidate_directions=sorted(directions(candidate_text)),
    )


def deterministic_class(features: FeatureSet) -> str:
    """Fallback classification when the provider gives no decision for a pair."""
    score = features.score
    has_identity_signal = (
        features.actor_overlap >= 0.35
        or features.object_overlap >= 0.35
        or features.location_overlap >= 0.5
    )
    if (
        score >= 0.55
        and features.action_similarity >= 0.3
        and has_identity_signal
        and features.temporal_compatibility != "conflicting"
        and not features.opposite_actions
    ):
        return "strong_match"
    if score >= 0.34 and features.action_similarity >= 0.2:
        return "possible_match"
    if score >= 0.22 or features.action_similarity >= 0.2:
        return "ambiguous_match"
    return "no_match"


def apply_guardrails(match_class: str, features: FeatureSet, explanation: str) -> tuple[str, str]:
    rank = {
        "strong_match": 3,
        "possible_match": 2,
        "ambiguous_match": 1,
        "no_match": 0,
    }
    ceiling = "strong_match"
    reasons: list[str] = []

    if features.opposite_actions:
        ceiling = "possible_match"
        reasons.append("opposite_action_guardrail")
    if features.actor_overlap == 0.0 and features.object_overlap == 0.0:
        ceiling = "ambiguous_match"
        reasons.append("identity_overlap_guardrail")

    capped = match_class
    if rank[match_class] > rank[ceiling]:
        capped = ceiling
    note = explanation
    if reasons:
        note = f"{note} Guardrail: {', '.join(reasons)}."
    return capped, note
