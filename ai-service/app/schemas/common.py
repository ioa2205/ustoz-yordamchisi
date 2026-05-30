"""Shared schemas used by every AI endpoint."""

from __future__ import annotations

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Locale = Literal["en", "ru", "uz"]

# `auto` is resolved at the service layer based on feature/complexity; callers
# do not need to know which Gemini variant runs. `flash` is cheap+fast,
# `reasoning` is the Pro model, `image` is the image-generation model.
ModelChoice = Literal["auto", "flash", "reasoning", "image"]


class RequestMeta(BaseModel):
    """Optional caller-supplied metadata. Echoed back in ResponseMeta."""

    model_config = ConfigDict(extra="forbid")

    user_id: str | None = Field(default=None, alias="userId")
    locale: Locale | None = None
    request_id: str | None = Field(default=None, alias="requestId")


class ResponseMeta(BaseModel):
    """Per-call meta returned alongside every successful AI response."""

    model_config = ConfigDict(extra="forbid")

    request_id: str = Field(..., alias="requestId")
    feature: str
    model: str
    prompt_version: str = Field(..., alias="promptVersion")
    input_tokens: int = Field(..., alias="inputTokens")
    output_tokens: int = Field(..., alias="outputTokens")
    estimated_cost_usd: Decimal = Field(..., alias="estimatedCostUsd")
    duration_ms: int = Field(..., alias="durationMs")
    cache_hit_ratio: float | None = Field(default=None, alias="cacheHitRatio")


class AiError(BaseModel):
    """Canonical error envelope body. Matches NestJS HttpExceptionFilter."""

    code: str
    message: str
    details: object | None = None
    request_id: str | None = Field(default=None, alias="requestId")
    documentation_url: str | None = Field(default=None, alias="documentationUrl")


class AiErrorResponse(BaseModel):
    error: AiError
