"""Lesson-chat endpoint — grounded Q&A over a lesson plan + live transcript."""

from __future__ import annotations

from fastapi import APIRouter, Request

from ..logging import bind_contextvars
from ..schemas.chat import ChatInput, ChatOutput
from ..schemas.common import ResponseMeta
from ..services.gemini import get_gemini_client

router = APIRouter(prefix="/chat", tags=["chat"])

FEATURE = "lesson_chat"
PROMPT_VERSION = "lesson_chat/v1"

_SYSTEM_BASE = (
    "You are an assistant helping a teacher during a live class. Answer the "
    "teacher's question using ONLY the lesson plan and live transcript provided "
    "as context. Be concise and practical. If the answer is not in the context, "
    "say so briefly and offer a reasonable suggestion. Reply in the teacher's "
    "language ({language})."
)


def _build_system_instruction(payload: ChatInput) -> str:
    parts = [_SYSTEM_BASE.format(language=payload.language)]
    if payload.lesson_context:
        parts.append("\n\n=== LESSON PLAN ===\n" + payload.lesson_context.strip())
    if payload.transcript_context:
        parts.append("\n\n=== LIVE TRANSCRIPT ===\n" + payload.transcript_context.strip())
    return "".join(parts)


def _build_contents(payload: ChatInput) -> str:
    lines: list[str] = []
    for message in payload.history:
        speaker = "Teacher" if message.role == "user" else "Assistant"
        lines.append(f"{speaker}: {message.content}")
    lines.append(f"Teacher: {payload.question}")
    lines.append("Assistant:")
    return "\n".join(lines)


@router.post("", response_model=ChatOutput)
async def chat(payload: ChatInput, request: Request) -> ChatOutput:
    client = get_gemini_client()
    model = client.resolve_model(payload.model)
    bind_contextvars(feature=FEATURE, model=model, prompt_version=PROMPT_VERSION)

    result = await client.generate(
        model=model,
        contents=_build_contents(payload),
        system_instruction=_build_system_instruction(payload),
        temperature=0.4,
        max_output_tokens=1024,
    )

    meta = ResponseMeta(
        requestId=request.state.request_id,
        feature=FEATURE,
        model=model,
        promptVersion=PROMPT_VERSION,
        inputTokens=result.input_tokens,
        outputTokens=result.output_tokens,
        estimatedCostUsd=result.estimated_cost_usd,
        durationMs=result.duration_ms,
        cacheHitRatio=result.cache_hit_ratio,
    )
    return ChatOutput(answer=result.text or "", meta=meta)
