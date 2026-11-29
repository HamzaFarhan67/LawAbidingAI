"""LLM provider selection."""

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.providers.llm.base import LLMProvider
from app.providers.llm.mock import MockLLMProvider
from app.providers.llm.openrouter import OpenRouterLLMProvider


@lru_cache
def get_llm() -> LLMProvider:
    settings = get_settings()
    if settings.provider_mode == "mock" or settings.llm_provider == "mock":
        return MockLLMProvider()
    if settings.llm_provider == "openrouter":
        if not (settings.openrouter_api_key or settings.llm_api_key):
            raise AppError(
                501,
                "openrouter_api_key_missing",
                "Set OPENROUTER_API_KEY (or LLM_API_KEY) to use OpenRouter.",
            )
        if not settings.llm_model:
            raise AppError(
                501,
                "llm_model_missing",
                "Set LLM_MODEL to an OpenRouter model id, for example anthropic/claude-haiku-5.5.",
            )
        return OpenRouterLLMProvider(settings)
    raise AppError(
        501,
        "llm_provider_unavailable",
        "The configured LLM provider is not available in this build. Use mock or openrouter.",
    )
