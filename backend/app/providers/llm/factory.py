"""LLM provider selection."""

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.providers.llm.base import LLMProvider
from app.providers.llm.mock import MockLLMProvider


@lru_cache
def get_llm() -> LLMProvider:
    settings = get_settings()
    if settings.llm_provider == "mock":
        return MockLLMProvider()
    raise AppError(
        501,
        "llm_provider_unavailable",
        "The configured LLM provider is not available in this build. Use the mock provider.",
    )
