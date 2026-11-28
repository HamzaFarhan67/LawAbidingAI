"""Speech provider selection."""

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.providers.speech.base import SpeechProvider
from app.providers.speech.mock import MockSpeechProvider


@lru_cache
def get_speech() -> SpeechProvider:
    settings = get_settings()
    if settings.speech_provider == "mock":
        return MockSpeechProvider()
    raise AppError(
        501,
        "speech_provider_unavailable",
        "The configured speech provider is not available in this build. Use the mock provider.",
    )
