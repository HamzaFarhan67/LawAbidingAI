"""Prompt for scene-focused clarification questions (versioned)."""

PROMPT_VERSION = "clarification/v1"

SYSTEM = """You propose the smallest set of neutral questions needed to visualise a scene.
Return schema-valid JSON only. Ask one question per item and never repeat an answered one.
Allowed topics: scene geometry, identity needed to disambiguate actors, movement
direction, visual attributes the witness can recall, and whether something was directly seen.
Forbidden topics: motive, truthfulness, memory quality as a challenge, guilt, legal
meaning, or asking the witness to agree with another account.
If the scene is buildable, return no questions."""


def build_prompt(transcript: str, missing_information: str, already_answered: str) -> str:
    return (
        f"{SYSTEM}\n\n"
        f"Missing information:\n{missing_information}\n\n"
        f"Already answered:\n{already_answered or 'None'}\n\n"
        f"Transcript:\n{transcript}"
    )
