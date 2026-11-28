"""Deterministic, offline speech provider backed by scenario fixtures."""

from __future__ import annotations

from app.providers.mock.scenarios import load_fixture, resolve_scenario
from app.providers.speech.base import (
    SpeechProvider,
    SpeechProviderError,
    SpeechRequest,
    SpeechResult,
)


class MockSpeechProvider(SpeechProvider):
    name = "mock"
    model = "fixture-transcript-v1"

    def transcribe(self, request: SpeechRequest) -> SpeechResult:
        scenario = resolve_scenario(request.scenario_key, request.witness_identifier)
        if "fail" in scenario:
            raise SpeechProviderError("The mock speech provider was asked to fail.")
        try:
            payload = load_fixture(scenario, "transcript.json")
        except FileNotFoundError as exc:
            raise SpeechProviderError(str(exc)) from exc
        text = str(payload.get("text", "")).strip()
        if not text:
            raise SpeechProviderError("The mock transcript fixture is empty.")
        return SpeechResult(
            text=text,
            provider=self.name,
            model=self.model,
            language=payload.get("language", "en"),
            duration_seconds=payload.get("duration_seconds"),
        )
