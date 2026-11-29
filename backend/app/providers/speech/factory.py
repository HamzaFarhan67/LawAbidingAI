"""Speech provider selection."""

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.providers.speech.base import SpeechProvider
from app.providers.speech.mock import MockSpeechProvider
from app.providers.speech.openrouter import OpenRouterSpeechProvider


@lru_cache
def get_speech() -> SpeechProvider:
    settings = get_settings()
    if settings.provider_mode == "mock" or settings.speech_provider == "mock":
        return MockSpeechProvider()
    if settings.speech_provider == "openrouter":
        if not (settings.openrouter_api_key or settings.speech_api_key):
            raise AppError(
                501,
                "openrouter_api_key_missing",
                "Set OPENROUTER_API_KEY (or SPEECH_API_KEY) to use OpenRouter.",
            )
        if not settings.speech_model:
            raise AppError(
                501,
                "speech_model_missing",
                "Set SPEECH_MODEL to an OpenRouter transcription model id.",
            )
        return OpenRouterSpeechProvider(settings)
    raise AppError(
        501,
        "speech_provider_unavailable",
        "The configured speech provider is not available in this build. "
        "Use mock or openrouter.",
    )
