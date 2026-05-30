"""Service configuration loaded once at startup via pydantic-settings."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Process-wide settings. Fails fast on a missing required key."""

    model_config = SettingsConfigDict(
        env_file=None,
        case_sensitive=False,
        extra="ignore",
    )

    # ── Service ──
    ENVIRONMENT: Literal["development", "test", "production"] = "development"
    LOG_LEVEL: Literal["debug", "info", "warning", "error", "critical"] = "info"
    SERVICE_NAME: str = "ai-service"

    # ── Internal auth (shared secret with NestJS backend) ──
    # Either token is accepted. AI_INTERNAL_TOKEN_NEXT exists so we can rotate
    # without downtime: set both, deploy AI service first, deploy backend with
    # the new value, then drop the old one.
    AI_INTERNAL_TOKEN: str = Field(default="", min_length=0)
    AI_INTERNAL_TOKEN_NEXT: str = Field(default="", min_length=0)

    # ── Gemini ──
    GEMINI_API_KEY: str = Field(default="")
    GEMINI_DEFAULT_MODEL: str = "gemini-2.5-flash"
    GEMINI_REASONING_MODEL: str = "gemini-2.5-pro"
    GEMINI_IMAGE_MODEL: str = "gemini-2.5-flash-image-preview"
    GEMINI_AUDIO_MODEL: str = "gemini-2.5-flash"
    TRANSCRIPTION_FALLBACK_PROVIDER: Literal["off", "external"] = "off"
    TRANSCRIPTION_FALLBACK_URL: str = ""

    # ── Tuning ──
    HTTP_TIMEOUT_SECONDS: float = 60.0
    GEMINI_MAX_RETRIES: int = 3
    DEFAULT_TEMPERATURE: float = 0.7
    DEFAULT_MAX_OUTPUT_TOKENS: int = 8192

    @property
    def is_test(self) -> bool:
        return self.ENVIRONMENT == "test"

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    def accepted_internal_tokens(self) -> tuple[str, ...]:
        return tuple(t for t in (self.AI_INTERNAL_TOKEN, self.AI_INTERNAL_TOKEN_NEXT) if t)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
