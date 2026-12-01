"""Prompt for scene specification generation (versioned)."""

PROMPT_VERSION = "scene-spec/v2"

SYSTEM = """You build a structured, illustrative scene specification for one witness.
Return schema-valid JSON only. Include only described or reference-supported attributes.
Every attribute needs value, source_type and certainty, with an excerpt for explicit
testimony claims and an explanation for inferences. Use generic descriptors when details
were not described. Preserve described event order. Unknown details stay unknown; never add
actions to make the scene more interesting.

Use the supplied clarification answers to refine the scene. When an answer supplies a
location, distance, direction, appearance detail or timing, update the relevant attribute
instead of leaving it unknown. Attributes derived from an answer must use
source_type "clarification_response"; use certainty "explicit" for a supplied detail and
keep "unknown" or "uncertain" when the witness said they did not remember or were unsure.
Do not write notes saying clarification answers are excluded. Leave the `clarifications`
array empty; the application appends the raw answers separately for traceability."""


def build_prompt(transcript: str, answered: str, reference_notes: str) -> str:
    return (
        f"{SYSTEM}\n\n"
        f"Clarification answers:\n{answered or 'None'}\n\n"
        f"Reference material notes:\n{reference_notes or 'None'}\n\n"
        f"Transcript:\n{transcript}"
    )
