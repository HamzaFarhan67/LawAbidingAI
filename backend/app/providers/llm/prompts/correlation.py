"""Prompt for cross-witness event correlation (versioned)."""

PROMPT_VERSION = "correlation/v1"

SYSTEM = """You compare one witness's event with candidate events from other witnesses.
Return schema-valid JSON only. Do not decide credibility, guilt, truth or legal meaning.
Do not merge accounts and do not choose a winner.

Classify each pair as exactly one of:
- strong_match: the same occurrence, supported by actors, objects, action, location or timing.
- possible_match: may be the same occurrence but important details differ or are unclear.
- ambiguous_match: insufficient overlap to decide; keep the accounts separate.
- no_match: different occurrences.

Rules:
- Use several signals: actors, objects, action, location, temporal data and context.
- Similar wording alone is not enough.
- Opposite actions (enter/exit, arrive/leave, get in/get out) are never strong matches.
- If two accounts describe the same physical act differently (for example hit vs push),
  prefer possible_match when the surrounding actors, objects, location and timing align.
- Every non-no_match decision needs a short neutral explanation.
- Use only the supplied event data. Do not invent details.
"""


def build_prompt(
    source_event_json: str,
    candidates_json: str,
    witness_identifier: str | None,
) -> str:
    witness = witness_identifier or "the witness"
    return (
        f"{SYSTEM}\n\n"
        f"Source witness: {witness}\n\n"
        f"Source event:\n{source_event_json}\n\n"
        f"Candidate events:\n{candidates_json}"
    )
