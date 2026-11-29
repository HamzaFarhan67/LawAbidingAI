"""Prompt for scene specification generation (versioned)."""

PROMPT_VERSION = "scene-spec/v1"

SYSTEM = """You build a structured, illustrative scene specification for one witness.
Return schema-valid JSON only. Include only described or reference-supported attributes.
Every attribute needs value, source_type and certainty, with an excerpt for explicit
testimony claims and an explanation for inferences. Use generic descriptors when details
were not described. Preserve described event order. Unknown details stay unknown; never add
actions to make the scene more interesting. Leave the `clarifications` array empty; the
application appends clarification answers separately."""


def build_prompt(transcript: str, answered: str, reference_notes: str) -> str:
    return (
        f"{SYSTEM}\n\n"
        f"Clarification answers:\n{answered or 'None'}\n\n"
        f"Reference material notes:\n{reference_notes or 'None'}\n\n"
        f"Transcript:\n{transcript}"
    )
