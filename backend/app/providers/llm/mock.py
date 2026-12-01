"""Deterministic, offline LLM provider backed by per-scenario fixtures."""

from __future__ import annotations

from app.providers.llm.base import (
    ClarificationRequest,
    ConflictDetectionRequest,
    CorrelationRequest,
    EventExtractionRequest,
    ImageAnalysisRequest,
    LLMProvider,
    SceneSpecificationRequest,
    TestimonyAnalysisRequest,
)
from app.providers.mock.scenarios import load_fixture, load_optional_fixture, resolve_scenario
from app.schemas.ai import (
    ClarificationPlan,
    ImageAnalysis,
    SceneSpecification,
    TestimonyAnalysis,
)
from app.schemas.correlation import (
    ConflictFinding,
    ConflictFindings,
    CorrelationDecisions,
    CorrelationPairDecision,
)
from app.schemas.events import ExtractedEvents


class MockLLMProvider(LLMProvider):
    name = "mock"
    model = "fixture-structured-v1"

    def _scenario(self, scenario_key: str | None, witness_identifier: str | None) -> str:
        return resolve_scenario(scenario_key, witness_identifier)

    def analyse_testimony(self, request: TestimonyAnalysisRequest) -> TestimonyAnalysis:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_fixture(scenario, "analysis.json")
        return TestimonyAnalysis.model_validate(payload)

    def analyse_image(self, request: ImageAnalysisRequest) -> ImageAnalysis:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_fixture(scenario, "image_analysis.json")
        return ImageAnalysis.model_validate(payload)

    def plan_clarification(self, request: ClarificationRequest) -> ClarificationPlan:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_fixture(scenario, "clarification.json")
        return ClarificationPlan.model_validate(payload)

    def build_scene_specification(
        self, request: SceneSpecificationRequest
    ) -> SceneSpecification:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_fixture(scenario, "scene.json")
        return SceneSpecification.model_validate(payload)

    def extract_events(self, request: EventExtractionRequest) -> ExtractedEvents:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_fixture(scenario, "events.json")
        return ExtractedEvents.model_validate(payload)

    def correlate_events(self, request: CorrelationRequest) -> CorrelationDecisions:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_optional_fixture(scenario, "correlation.json") or {"pairs": []}
        source_sequence = request.source_event.get("sequence")
        decisions: list[CorrelationPairDecision] = []
        for pair in payload.get("pairs", []):
            if source_sequence is None or int(pair.get("source_sequence", -1)) != int(
                source_sequence
            ):
                continue
            candidate = next(
                (
                    item
                    for item in request.candidates
                    if int(item.get("sequence", -1))
                    == int(pair.get("candidate_sequence", -2))
                ),
                None,
            )
            if candidate is None:
                continue
            decisions.append(
                CorrelationPairDecision(
                    source_event_id=str(request.source_event["id"]),
                    candidate_event_id=str(candidate["id"]),
                    match_class=pair["match_class"],
                    explanation=pair.get(
                        "explanation", "Fixture correlation decision."
                    ),
                    signals={},
                )
            )
        return CorrelationDecisions(decisions=decisions)

    def detect_conflicts(self, request: ConflictDetectionRequest) -> ConflictFindings:
        scenario = self._scenario(request.scenario_key, request.witness_identifier)
        payload = load_optional_fixture(scenario, "conflicts.json") or {"conflicts": []}
        source_sequence = request.source_event.get("sequence")
        candidate_sequence = request.candidate_event.get("sequence")
        findings: list[ConflictFinding] = []
        for item in payload.get("conflicts", []):
            if int(item.get("source_sequence", -1)) != int(source_sequence or -2):
                continue
            if int(item.get("candidate_sequence", -1)) != int(candidate_sequence or -2):
                continue
            findings.append(
                ConflictFinding(
                    source_event_id=str(request.source_event["id"]),
                    candidate_event_id=str(request.candidate_event["id"]),
                    conflict_type=item["conflict_type"],
                    description=item["description"],
                    source_observation_id=request.source_observation.get("id"),
                    candidate_observation_id=request.candidate_observation.get("id"),
                    source_excerpt=request.source_observation.get("excerpt", ""),
                    candidate_excerpt=request.candidate_observation.get("excerpt", ""),
                )
            )
        return ConflictFindings(conflicts=findings)
