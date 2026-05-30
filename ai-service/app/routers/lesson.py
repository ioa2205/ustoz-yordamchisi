"""Lesson-plan endpoints."""

from __future__ import annotations

import json

from fastapi import APIRouter, Request
from sse_starlette.sse import EventSourceResponse

from ..middleware.exception_handler import AiServiceError
from ..schemas.lesson_plan import LessonPlanInput, LessonPlanOutput, RefineLessonInput
from ..services.gemini import get_gemini_client
from ..services.lesson_service import generate_lesson_plan
from ..services.prompts.registry import get_active

router = APIRouter(prefix="/lesson-plan", tags=["lesson-plan"])


@router.post("", response_model=LessonPlanOutput)
async def create_lesson_plan(payload: LessonPlanInput, request: Request) -> LessonPlanOutput:
    return await generate_lesson_plan(
        input=payload, request_id=request.state.request_id
    )


@router.post("/refine")
async def refine_lesson_plan(payload: RefineLessonInput, request: Request) -> dict:
    # The refine prompt is a stub in Phase 5. We surface a clean 501 so the
    # backend gateway has something concrete to report.
    raise AiServiceError(
        "Lesson-plan refinement is not yet implemented (Phase 7)",
    )


@router.post("/stream")
async def stream_lesson_plan(payload: LessonPlanInput, request: Request) -> EventSourceResponse:
    """SSE token stream → `event: token`, then `event: meta`, then `event: done`."""

    version_str, render = get_active("lesson_plan")
    system_instruction, user_prompt = render(payload)
    client = get_gemini_client()
    model = client.resolve_model(payload.options.model)

    async def event_source():
        token_count = 0
        try:
            async for chunk in client.stream(
                model=model,
                contents=user_prompt,
                system_instruction=system_instruction,
                response_mime_type="application/json",
                temperature=payload.options.temperature,
                max_output_tokens=payload.options.max_output_tokens,
            ):
                text = getattr(chunk, "text", None)
                if text:
                    token_count += 1
                    yield {"event": "token", "data": text}
            yield {
                "event": "meta",
                "data": json.dumps(
                    {
                        "feature": "lesson_plan",
                        "promptVersion": version_str,
                        "model": model,
                        "requestId": request.state.request_id,
                        "tokensEmitted": token_count,
                    }
                ),
            }
        except AiServiceError as e:
            yield {
                "event": "error",
                "data": json.dumps({"code": e.code, "message": e.message}),
            }
        finally:
            yield {"event": "done", "data": "[DONE]"}

    return EventSourceResponse(event_source())
