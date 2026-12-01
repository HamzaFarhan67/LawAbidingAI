"""LLM provider contract for the separate Phase 2 operations.

Each method is one focused AI operation with its own validated output model. Providers
may not return raw payloads; services persist only these models.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from app.schemas.ai import (
    ClarificationPlan,
    ImageAnalysis,
    SceneSpecification,
    TestimonyAnalysis,
)
from app.schemas.correlation import (
    ConflictFindings,
    CorrelationDecisions,
)
from app.schemas.events import ExtractedEvents


class LLMProviderError(RuntimeError):
    """A provider-level failure that should surface as a failed job."""


@dataclass(frozen=True)
class AnswerContext:
    key: str
    question: str
    answer: str
    answer_kind: str


@dataclass(frozen=True)
class TestimonyAnalysisRequest:
    transcript: str
    scenario_key: str | None = None
    witness_identifier: str | None = None


@dataclass(frozen=True)
class ImageAnalysisRequest:
    image: bytes
    mime_type: str
    usage_role: str
    filename: str = ""
    scenario_key: str | None = None
    witness_identifier: str | None = None


@dataclass(frozen=True)
class ClarificationRequest:
    transcript: str
    analysis: TestimonyAnalysis
    scenario_key: str | None = None
    witness_identifier: str | None = None


@dataclass(frozen=True)
class SceneSpecificationRequest:
    transcript: str
    analysis: TestimonyAnalysis
    answers: list[AnswerContext] = field(default_factory=list)
    scenario_key: str | None = None
    witness_identifier: str | None = None


@dataclass(frozen=True)
class EventExtractionRequest:
    transcript: str
    analysis: TestimonyAnalysis | None = None
    answers: list[AnswerContext] = field(default_factory=list)
    scenario_key: str | None = None
    witness_identifier: str | None = None


@dataclass(frozen=True)
class CorrelationRequest:
    source_event: dict
    candidates: list[dict] = field(default_factory=list)
    scenario_key: str | None = None
    witness_identifier: str | None = None


@dataclass(frozen=True)
class ConflictDetectionRequest:
    source_event: dict
    candidate_event: dict
    source_observation: dict
    candidate_observation: dict
    scenario_key: str | None = None
    witness_identifier: str | None = None


class LLMProvider(ABC):
    name: str = "base"
    model: str = ""

    @abstractmethod
    def analyse_testimony(self, request: TestimonyAnalysisRequest) -> TestimonyAnalysis:
        """Extract structured scene information from one account."""

    @abstractmethod
    def analyse_image(self, request: ImageAnalysisRequest) -> ImageAnalysis:
        """Describe only visible image content, separated from interpretation."""

    @abstractmethod
    def plan_clarification(self, request: ClarificationRequest) -> ClarificationPlan:
        """Propose the smallest set of scene-focused questions."""

    @abstractmethod
    def build_scene_specification(
        self, request: SceneSpecificationRequest
    ) -> SceneSpecification:
        """Build a validated, source-attributed scene specification."""

    @abstractmethod
    def extract_events(self, request: EventExtractionRequest) -> ExtractedEvents:
        """Extract discrete events in the witness's described order."""

    @abstractmethod
    def correlate_events(self, request: CorrelationRequest) -> CorrelationDecisions:
        """Classify one source event against candidate events."""

    @abstractmethod
    def detect_conflicts(self, request: ConflictDetectionRequest) -> ConflictFindings:
        """Identify differences between two observations of the same or linked event."""
