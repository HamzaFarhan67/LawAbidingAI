"""Deterministic, offline LLM provider backed by per-scenario fixtures."""

from __future__ import annotations

from app.providers.llm.base import (
    ClarificationRequest,
    EventExtractionRequest,
    ImageAnalysisRequest,
    LLMProvider,
    SceneSpecificationRequest,
    TestimonyAnalysisRequest,
)
from app.providers.mock.scenarios import load_fixture, resolve_scenario
from app.schemas.ai import (
    ClarificationPlan,
    ImageAnalysis,
    SceneSpecification,
    TestimonyAnalysis,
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
