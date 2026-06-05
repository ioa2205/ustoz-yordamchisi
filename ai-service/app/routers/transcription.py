"""ClassScribe transcription and summary endpoints."""

from __future__ import annotations

import base64
import time
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any
from uuid import uuid4

import httpx
from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from ..config import Settings, get_settings
from ..middleware.exception_handler import AiRateLimitedError, AiValidationError
from ..services.gemini import GeminiClient, get_gemini_client, reset_gemini_client_for_tests

router = APIRouter(prefix="/transcription", tags=["transcription"])
summary_router = APIRouter(prefix="/summary", tags=["summary"])

TRANSCRIPTION_PROMPT_VERSION = "class-scribe-transcription-v1"
TEACHER_SUMMARY_PROMPT_VERSION = "class-scribe-teacher-summary-v1"
STUDENT_SUMMARY_PROMPT_VERSION = "class-scribe-student-summary-v1"


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    session_id: str = Field(..., alias="sessionId")
    user_id: str = Field(..., alias="userId")


class StartResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    session_token: str = Field(..., alias="sessionToken")


class ChunkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    session_token: str = Field(..., alias="sessionToken")
    session_id: str = Field(..., alias="sessionId")
    user_id: str = Field(..., alias="userId")
    sequence: int
    mime_type: str = Field(..., alias="mimeType")
    base64_audio: str = Field(..., alias="base64")


class ChunkResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    text: str
    is_final: bool = Field(..., alias="isFinal")
    start_ms: int = Field(..., alias="startMs")
    end_ms: int = Field(..., alias="endMs")
    speaker_label: str | None = Field(default=None, alias="speakerLabel")


class EndRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    user_id: str = Field(..., alias="userId")
    session_id: str = Field(..., alias="sessionId")
    session_token: str = Field(..., alias="sessionToken")


class SummaryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    user_id: str = Field(..., alias="userId")
    session_id: str = Field(..., alias="sessionId")
    transcript: str


@dataclass
class TranscriptionSession:
    session_id: str
    user_id: str
    token: str
    opened_at: float = field(default_factory=time.time)
    closed_at: float | None = None


class TranscriptionAdapter:
    def __init__(
        self,
        settings: Settings | None = None,
        gemini: GeminiClient | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.gemini = gemini or get_gemini_client()

    async def transcribe_chunk(self, request: ChunkRequest) -> ChunkResponse:
        try:
            audio = base64.b64decode(request.base64_audio, validate=True)
        except Exception as exc:
            raise AiValidationError("Invalid base64 audio chunk") from exc
        if len(audio) > 64 * 1024:
            raise AiValidationError("Audio chunk exceeds 64 KB")

        if self.settings.TRANSCRIPTION_FALLBACK_PROVIDER == "external":
            return await self._external_transcribe(request)

        if self.settings.GEMINI_API_KEY and not self.settings.is_test:
            result = await self.gemini.generate(
                model=self.settings.GEMINI_AUDIO_MODEL,
                contents=[
                    "Transcribe this short classroom audio chunk. Return plain text only.",
                    {
                        "inline_data": {
                            "mime_type": request.mime_type,
                            "data": request.base64_audio,
                        }
                    },
                ],
                temperature=0,
                max_output_tokens=512,
            )
            text = result.text.strip()
        else:
            text = _test_transcript_text(audio, request.sequence)

        start_ms = request.sequence * 1000
        return ChunkResponse(
            text=text,
            is_final=True,
            start_ms=start_ms,
            end_ms=start_ms + 1000,
            speaker_label="unknown",
        )

    async def _external_transcribe(self, request: ChunkRequest) -> ChunkResponse:
        if not self.settings.TRANSCRIPTION_FALLBACK_URL:
            raise AiValidationError("External transcription fallback is not configured")
        async with httpx.AsyncClient(timeout=self.settings.HTTP_TIMEOUT_SECONDS) as client:
            response = await client.post(
                self.settings.TRANSCRIPTION_FALLBACK_URL,
                json=request.model_dump(by_alias=True),
            )
        if response.status_code == 429:
            raise AiRateLimitedError("External transcription provider rate limited the request")
        response.raise_for_status()
        return ChunkResponse.model_validate(response.json())


_sessions: dict[str, TranscriptionSession] = {}
_adapter: TranscriptionAdapter | None = None


def get_transcription_adapter() -> TranscriptionAdapter:
    global _adapter
    if _adapter is None:
        _adapter = TranscriptionAdapter()
    return _adapter


def reset_transcription_state_for_tests() -> None:
    global _adapter
    _sessions.clear()
    _adapter = None
    reset_gemini_client_for_tests()


@router.post("/start", response_model=StartResponse, response_model_by_alias=True)
async def start_transcription(request: StartRequest) -> StartResponse:
    token = f"scribe_{uuid4().hex}"
    _sessions[token] = TranscriptionSession(
        session_id=request.session_id,
        user_id=request.user_id,
        token=token,
    )
    return StartResponse(session_token=token)


@router.post("/chunk", response_model=ChunkResponse, response_model_by_alias=True)
async def transcribe_chunk(request: ChunkRequest) -> ChunkResponse:
    session = _require_open_session(request.session_token, request.session_id, request.user_id)
    if session.closed_at is not None:
        raise AiValidationError("Transcription session is closed")
    return await get_transcription_adapter().transcribe_chunk(request)


@router.post("/end")
async def end_transcription(request: EndRequest) -> dict[str, bool]:
    session = _require_open_session(request.session_token, request.session_id, request.user_id)
    session.closed_at = time.time()
    return {"ok": True}


@summary_router.post("/teacher")
async def teacher_summary(request: SummaryRequest) -> dict[str, Any]:
    return await _summary(request, "teacher")


@summary_router.post("/student")
async def student_summary(request: SummaryRequest) -> dict[str, Any]:
    return await _summary(request, "student")


async def _summary(request: SummaryRequest, audience: str) -> dict[str, Any]:
    settings = get_settings()
    prompt_version = (
        TEACHER_SUMMARY_PROMPT_VERSION if audience == "teacher" else STUDENT_SUMMARY_PROMPT_VERSION
    )
    if settings.GEMINI_API_KEY and not settings.is_test:
        result = await get_gemini_client().generate(
            model=settings.GEMINI_DEFAULT_MODEL,
            contents=(
                f"Create a concise {audience} ClassScribe summary from this transcript. "
                f"Transcript:\n{request.transcript}"
            ),
            response_mime_type="application/json",
            temperature=0.2,
            max_output_tokens=1200,
        )
        content = result.data if isinstance(result.data, dict) else {"summary": result.text}
        return {
            "content": content,
            "meta": {
                "requestId": request.session_id,
                "feature": f"summary_{audience}",
                "model": result.model,
                "promptVersion": prompt_version,
                "inputTokens": result.input_tokens,
                "outputTokens": result.output_tokens,
                "estimatedCostUsd": str(result.estimated_cost_usd),
                "durationMs": result.duration_ms,
                "cacheHitRatio": result.cache_hit_ratio,
            },
        }

    lines = [line.strip() for line in request.transcript.splitlines() if line.strip()]
    content = {
        "summary": " ".join(lines[:3]) if lines else "No transcript was captured.",
        "highlights": lines[:5],
        "nextSteps": (
            [] if audience == "student" else ["Review generated transcript before sharing."]
        ),
    }
    return {
        "content": content,
        "meta": {
            "requestId": request.session_id,
            "feature": f"summary_{audience}",
            "model": "deterministic-test",
            "promptVersion": prompt_version,
            "inputTokens": len(request.transcript.split()),
            "outputTokens": len(str(content).split()),
            "estimatedCostUsd": str(Decimal("0")),
            "durationMs": 1,
            "cacheHitRatio": None,
        },
    }


def _require_open_session(token: str, session_id: str, user_id: str) -> TranscriptionSession:
    session = _sessions.get(token)
    if session is None or session.session_id != session_id or session.user_id != user_id:
        raise AiValidationError("Unknown transcription session")
    if session.closed_at is not None:
        raise AiValidationError("Transcription session is closed")
    return session


def _test_transcript_text(audio: bytes, sequence: int) -> str:
    try:
        text = audio.decode("utf-8").strip()
    except UnicodeDecodeError:
        text = ""
    return text or f"audio chunk {sequence}"
