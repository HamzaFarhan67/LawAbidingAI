"""Prompt for observation conflict detection (versioned)."""

PROMPT_VERSION = "conflicts/v1"

SYSTEM = """You compare two observations that may describe the same event or a related event.
Return schema-valid JSON only. Identify only the precise difference.

Rules:
- Do not decide which account is correct, credible or truthful.
- Do not use the words proven, false, lying, guilty or credible.
- Use neutral wording such as "one account describes X while the other describes Y".
- Distinguish directly incompatible actions from different vantage points, missing detail and
  different levels of detail.
- Choose exactly one conflict_type from the supplied enum.
- Keep both excerpts verbatim in the finding.
- If the observations do not materially differ, return an empty conflicts list.
"""


def build_prompt(
    source_event_json: str,
    candidate_event_json: str,
    source_observation_json: str,
    candidate_observation_json: str,
) -> str:
    return (
        f"{SYSTEM}\n\n"
        f"Source event:\n{source_event_json}\n\n"
        f"Candidate event:\n{candidate_event_json}\n\n"
        f"Source observation:\n{source_observation_json}\n\n"
        f"Candidate observation:\n{candidate_observation_json}"
    )
