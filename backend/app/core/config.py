"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET = "dev-only-change-me-please-use-32-bytes"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "LawAbidingAI"
    app_env: str = "development"
    api_prefix: str = "/api"
    version: str = "0.1.0"

    database_url: str = "sqlite:///./var/app.db"
    secret_key: str = DEV_SECRET
    access_token_minutes: int = Field(default=480, ge=5, le=10080)

    cors_origins: str = "http://localhost:3000"
    cors_origin_regex: str = ""

    provider_mode: str = "mock"
    llm_provider: str = "mock"
    llm_model: str = ""
    llm_base_url: str = ""
    llm_api_key: str = ""
    speech_provider: str = "mock"
    speech_model: str = ""
    speech_fallback_model: str = ""
    speech_api_key: str = ""
    vision_provider: str = "mock"
    vision_model: str = ""
    vision_api_key: str = ""
    video_provider: str = "mock"
    video_model: str = ""
    video_api_key: str = ""

    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_app_title: str = "LawAbidingAI"
    openrouter_http_referer: str = ""
    openrouter_timeout_seconds: int = Field(default=180, ge=10, le=600)
    openrouter_video_poll_seconds: int = Field(default=10, ge=2, le=60)
    openrouter_video_timeout_seconds: int = Field(default=900, ge=60, le=1800)
    openrouter_video_duration: int = Field(default=15, ge=1, le=30)
    openrouter_video_resolution: str = "720p"
    openrouter_video_aspect_ratio: str = "16:9"
    openrouter_video_generate_audio: bool = False

    storage_provider: str = "local"
    media_root: str = "./var/media"
    s3_endpoint_url: str = ""
    s3_bucket: str = ""
    s3_region: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""

    max_upload_mb: int = Field(default=25, ge=1, le=200)
    max_images_per_testimony: int = Field(default=6, ge=1, le=20)
    max_clarification_questions: int = Field(default=4, ge=1, le=10)
    max_video_attempts: int = Field(default=2, ge=1, le=5)

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def media_root_path(self) -> Path:
        return Path(self.media_root)

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @model_validator(mode="after")
    def _guard_production_secret(self) -> "Settings":
        if self.app_env.lower() not in {"development", "test", "local"} and not self.secret_key:
            raise ValueError("SECRET_KEY must be set outside development.")
        if self.app_env.lower() == "production" and self.secret_key == DEV_SECRET:
            raise ValueError("Refusing to start production with the development SECRET_KEY.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
