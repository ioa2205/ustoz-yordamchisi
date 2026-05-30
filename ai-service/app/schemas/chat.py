"""Schemas for the lesson-chat endpoint ("Ask about this lesson").

The chat is grounded in a lesson plan and (optionally) the live transcript of
the session. History is kept client-side and replayed on each turn, so the
service itself stays stateless.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .common import Locale, ModelChoice, ResponseMeta


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=8000)


class ChatInput(BaseModel):
    """Body for `POST /v1/chat`."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    user_id: str | None = Field(default=None, alias="userId")
    language: Locale = "en"
    question: str = Field(..., min_length=1, max_length=4000)
    lesson_context: str | None = Field(default=None, max_length=20000, alias="lessonContext")
    transcript_context: str | None = Field(
        default=None, max_length=60000, alias="transcriptContext"
    )
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    model: ModelChoice = "auto"


class ChatOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: str
    meta: ResponseMeta
