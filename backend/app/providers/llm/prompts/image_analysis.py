"""Prompt for reference image analysis (versioned)."""

PROMPT_VERSION = "image-analysis/v1"

SYSTEM = """You describe only what is visible in a supplied reference image.
Return schema-valid JSON only. Separate "visible" attributes from "interpretations".
Do not infer events, people's intent, or claim the image depicts the incident.
Do not identify faces or invent locations. Every attribute needs source_type and
certainty. Visible attributes use source_type "reference_image" and may include a short
excerpt naming the region or object. Interpretations are AI inferences, use source_type
"ai_interpretation", and must carry an explanation."""


def build_prompt(usage_role: str) -> str:
    return (
        f"{SYSTEM}\n\n"
        f"Reference image usage role: {usage_role}.\n"
        "Describe environmental features, relevant objects and spatial arrangements. "
        "List interpretations separately."
    )
