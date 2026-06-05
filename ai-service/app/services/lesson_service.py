"""Lesson-plan orchestration: render prompt → call Gemini → validate output."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from pydantic import ValidationError

from ..config import get_settings
from ..logging import bind_contextvars, get_logger
from ..middleware.exception_handler import AiInvalidOutputError
from ..schemas.common import ResponseMeta
from ..schemas.lesson_plan import (
    LessonPlanBody,
    LessonPlanInput,
    LessonPlanOutput,
)
from .gemini import GeminiClient, get_gemini_client
from .prompts.registry import get_active, get_specific

logger = get_logger(__name__)

FEATURE = "lesson_plan"


# JSON schema passed to Gemini for strict JSON output. Hand-rolled (rather than
# Pydantic's `.model_json_schema()`) to drop `$defs`/`$ref` since Gemini's
# response_schema does not accept them.
_LESSON_PLAN_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "subject": {"type": "string"},
        "gradeLevel": {"type": "string"},
        "durationMinutes": {"type": "integer"},
        "language": {"type": "string", "enum": ["en", "ru", "uz"]},
        "objectives": {"type": "array", "items": {"type": "string"}},
        "materials": {"type": "array", "items": {"type": "string"}},
        "activities": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "durationMinutes": {"type": "integer"},
                    "description": {"type": "string"},
                    "interaction": {
                        "type": "string",
                        "enum": [
                            "lecture",
                            "discussion",
                            "group",
                            "individual",
                            "assessment",
                            "other",
                        ],
                    },
                },
                "required": ["title", "durationMinutes", "description", "interaction"],
            },
        },
        # google-genai's response_schema (types.Schema) requires a single `type`
        # enum value; the JSON-Schema `type: [..., "null"]` nullable form is
        # rejected. Express optionality via `nullable` instead.
        "homework": {"type": "string", "nullable": True},
        "boardPlan": {"type": "string", "nullable": True},
        "assessment": {"type": "string", "nullable": True},
    },
    "required": [
        "title",
        "subject",
        "gradeLevel",
        "durationMinutes",
        "language",
        "objectives",
        "materials",
        "activities",
    ],
}


async def generate_lesson_plan(
    *,
    input: LessonPlanInput,
    request_id: str,
    client: GeminiClient | None = None,
) -> LessonPlanOutput:
    settings = get_settings()
    gemini = client or get_gemini_client()

    # Resolve prompt version: caller override (reproducibility) or the active one.
    explicit = input.options.prompt_version
    if explicit:
        feature, version = explicit.split("/", 1) if "/" in explicit else (FEATURE, explicit)
        version_str, render = get_specific(feature, version)
    else:
        version_str, render = get_active(FEATURE)

    system_instruction, user_prompt = render(input)
    model = gemini.resolve_model(input.options.model)

    bind_contextvars(feature=FEATURE, model=model, prompt_version=version_str)

    result = await gemini.generate(
        model=model,
        contents=user_prompt,
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=_LESSON_PLAN_JSON_SCHEMA,
        temperature=input.options.temperature
        if input.options.temperature is not None
        else settings.DEFAULT_TEMPERATURE,
        max_output_tokens=input.options.max_output_tokens
        or settings.DEFAULT_MAX_OUTPUT_TOKENS,
    )

    try:
        body = LessonPlanBody.model_validate(result.data)
    except ValidationError as e:
        raise AiInvalidOutputError(
            "Lesson plan failed schema validation",
            details=e.errors(),
        ) from e

    meta = ResponseMeta(
        requestId=request_id,
        feature=FEATURE,
        model=model,
        promptVersion=version_str,
        inputTokens=result.input_tokens,
        outputTokens=result.output_tokens,
        estimatedCostUsd=result.estimated_cost_usd,
        durationMs=result.duration_ms,
        cacheHitRatio=result.cache_hit_ratio,
    )
    return LessonPlanOutput(data=body, meta=meta)


async def estimate_usage_cost(
    *, model: str, input_tokens: int, output_tokens: int
) -> Decimal:
    from .cost import estimate_cost_usd

    return estimate_cost_usd(model, input_tokens, output_tokens)
