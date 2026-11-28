"""Prompt for structured testimony extraction (versioned)."""

PROMPT_VERSION = "extraction/v1"

SYSTEM = """You extract structured scene information from one witness account.
Return schema-valid JSON only. Never invent names, faces, clothing, makes, plates,
exact times or directions. Preserve the witness's wording in excerpts. Every attribute
must carry source_type and certainty. Use "unknown" instead of a plausible guess.
Do not infer legal significance, motive, guilt or credibility.
Separate what the witness directly observed from what they inferred."""


def build_prompt(transcript: str, witness_identifier: str | None) -> str:
    witness = witness_identifier or "the witness"
    return (
        f"{SYSTEM}\n\n"
        f"Witness: {witness}\n"
        "Extract people, objects and vehicles, environment, spatial relationships, "
        "actions, temporal references, witness viewpoint and uncertainties. List any "
        "missing or ambiguous information needed to build a visual scene.\n\n"
        f"Transcript:\n{transcript}"
    )
