"""Scenario fixture resolution shared by the mock providers."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

FIXTURES = Path(__file__).resolve().parent / "fixtures"

_WITNESS_SCENARIOS = {"W001": "shop-w1", "W002": "shop-w2"}


def resolve_scenario(
    scenario_key: str | None,
    witness_identifier: str | None,
    transcript: str | None = None,
) -> str:
    if scenario_key:
        return scenario_key
    if witness_identifier in _WITNESS_SCENARIOS:
        return _WITNESS_SCENARIOS[witness_identifier]
    if transcript:
        lowered = transcript.lower()
        if "across the road" in lowered:
            return "shop-w2"
        if "north end" in lowered:
            return "shop-w1"
    return "shop-w1"


def base_scenario(scenario: str) -> str:
    return "shop-w2" if scenario.startswith("shop-w2") else "shop-w1"


def load_fixture(scenario: str, filename: str) -> Any:
    """Load a fixture, falling back to the base demo scenario for variants."""
    candidates = [FIXTURES / scenario / filename, FIXTURES / base_scenario(scenario) / filename]
    for candidate in candidates:
        if candidate.is_file():
            return json.loads(candidate.read_text(encoding="utf-8"))
    raise FileNotFoundError(f"Missing mock fixture {filename} for scenario '{scenario}'.")
