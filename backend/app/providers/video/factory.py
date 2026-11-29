"""Video provider selection."""

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.providers.video.base import VideoProvider
from app.providers.video.mock_ffmpeg import MockFFmpegVideoProvider
from app.providers.video.openrouter import OpenRouterVideoProvider


@lru_cache
def get_video() -> VideoProvider:
    settings = get_settings()
    if settings.provider_mode == "mock" or settings.video_provider == "mock":
        return MockFFmpegVideoProvider()
    if settings.video_provider == "openrouter":
        if not (settings.openrouter_api_key or settings.video_api_key):
            raise AppError(
                501,
                "openrouter_api_key_missing",
                "Set OPENROUTER_API_KEY (or VIDEO_API_KEY) to use OpenRouter.",
            )
        if not settings.video_model:
            raise AppError(
                501,
                "video_model_missing",
                "Set VIDEO_MODEL to an OpenRouter video model id.",
            )
        return OpenRouterVideoProvider(settings)
    raise AppError(
        501,
        "video_provider_unavailable",
        "The configured video provider is not available in this build. "
        "Use mock or openrouter.",
    )
