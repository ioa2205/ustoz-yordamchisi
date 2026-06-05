"""Gemini client wrapper.

Wraps `google-genai` with retry, prompt caching hints, content-filter
detection, and per-call cost estimation. Async-friendly: the SDK's `aio`
interface is used so calls integrate naturally into FastAPI handlers.

Behaviors:
    * Retries on 429, 503, and timeout (3 attempts, exp backoff to 2 s).
    * Raises `AiContentFilteredError` if Gemini blocks the prompt.
    * Raises `AiInvalidOutputError` if JSON-mode output fails to parse.
    * Returns `(parsed_data, meta)` so the caller doesn't need SDK types.
"""

from __future__ import annotations

import json
import time
from collections.abc import AsyncIterator
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

import httpx
from tenacity import (
    AsyncRetrying,
    RetryError,
    retry_if_exception,
    stop_after_attempt,
    wait_exponential,
)

from ..config import Settings, get_settings
from ..logging import get_logger
from ..middleware.exception_handler import (
    AiContentFilteredError,
    AiInvalidOutputError,
    AiRateLimitedError,
    AiServiceError,
    AiUpstreamTimeoutError,
)
from ..observability import (
    gemini_span,
    record_gemini_call,
    record_gemini_content_filtered,
    record_gemini_retry,
)
from .cost import cost_from_usage_metadata

logger = get_logger(__name__)


@dataclass
class GenerateResult:
    """Result of a non-streaming `generate` call."""

    text: str
    data: Any | None
    model: str
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: Decimal
    duration_ms: int
    cache_hit_ratio: float | None
    raw: Any


def _is_retryable(exc: BaseException) -> bool:
    if isinstance(exc, (httpx.TimeoutException, httpx.ConnectError, httpx.ReadError)):
        return True
    # google-genai raises module-specific errors; we detect by HTTP-like attrs.
    code = getattr(exc, "status_code", None) or getattr(exc, "code", None)
    if code in (429, 503):
        return True
    msg = str(exc)
    return "429" in msg or "503" in msg or "Resource exhausted" in msg


class GeminiClient:
    """Async Gemini client. One instance per process; safe to share."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()
        self._client = self._build_client()

    def _build_client(self) -> Any:
        api_key = self._settings.GEMINI_API_KEY
        if not api_key:
            # Allow construction without a key so tests can patch the SDK; any
            # real call will fail loudly when the patch isn't in place.
            logger.warning("gemini_api_key_missing")
        try:
            from google import genai  # type: ignore

            return genai.Client(api_key=api_key) if api_key else genai.Client()
        except ImportError:  # pragma: no cover - import guarded for stub envs
            logger.warning("google_genai_not_installed")
            return None

    def resolve_model(self, choice: str) -> str:
        s = self._settings
        match choice:
            case "auto" | "flash":
                return s.GEMINI_DEFAULT_MODEL
            case "reasoning":
                return s.GEMINI_REASONING_MODEL
            case "image":
                return s.GEMINI_IMAGE_MODEL
            case _:
                # Pass an explicit model name through unchanged (e.g. for tests).
                return choice

    async def generate(
        self,
        *,
        model: str,
        contents: str | list[Any],
        system_instruction: str | None = None,
        response_schema: Any | None = None,
        response_mime_type: str | None = None,
        max_output_tokens: int | None = None,
        temperature: float | None = None,
        cache_control: str | None = None,
    ) -> GenerateResult:
        """Generate a single response. Returns parsed JSON if requested."""

        if self._client is None:
            raise AiServiceError("Gemini SDK not initialised")

        config: dict[str, Any] = {}
        if system_instruction:
            config["system_instruction"] = system_instruction
        if temperature is not None:
            config["temperature"] = temperature
        if max_output_tokens is not None:
            config["max_output_tokens"] = max_output_tokens
        if response_mime_type:
            config["response_mime_type"] = response_mime_type
        if response_schema is not None:
            config["response_schema"] = response_schema
        if cache_control:
            config["cached_content"] = cache_control

        attempt_count = 0
        started = time.perf_counter()
        last_response: Any = None
        try:
            async for attempt in AsyncRetrying(
                retry=retry_if_exception(_is_retryable),
                stop=stop_after_attempt(self._settings.GEMINI_MAX_RETRIES),
                wait=wait_exponential(multiplier=0.2, max=2),
                reraise=True,
            ):
                with attempt:
                    attempt_count += 1
                    if attempt_count > 1:
                        record_gemini_retry(model, "retryable_upstream_error")
                    with gemini_span(model, "generate_content"):
                        last_response = await self._client.aio.models.generate_content(
                            model=model,
                            contents=contents,
                            config=config or None,
                        )
        except RetryError as e:
            raise AiUpstreamTimeoutError("Gemini call exhausted retries") from e
        except httpx.TimeoutException as e:
            raise AiUpstreamTimeoutError("Gemini call timed out") from e
        except Exception as e:
            if _is_retryable(e):
                code = getattr(e, "status_code", None) or getattr(e, "code", None)
                if code == 429:
                    raise AiRateLimitedError("Gemini rate limited") from e
                raise AiUpstreamTimeoutError("Gemini call failed after retries") from e
            raise

        duration_ms = int((time.perf_counter() - started) * 1000)
        response = last_response

        # Content-filter detection. SDK exposes `prompt_feedback.block_reason`.
        block_reason = _extract_block_reason(response)
        if block_reason:
            record_gemini_content_filtered()
            raise AiContentFilteredError(
                "Prompt was filtered by Gemini content policy",
                details={"reason": block_reason},
            )

        text = _extract_text(response)
        parsed: Any | None = None
        if response_mime_type == "application/json":
            try:
                parsed = json.loads(text) if text else None
            except json.JSONDecodeError as e:
                raise AiInvalidOutputError(
                    "Gemini returned non-JSON output despite JSON mode",
                    details={"snippet": text[:500]},
                ) from e

        usage = getattr(response, "usage_metadata", None)
        input_tokens, output_tokens, cost = cost_from_usage_metadata(model, usage)
        record_gemini_call(model, "generate_content", duration_ms)

        cache_hit_ratio: float | None = None
        cached = getattr(usage, "cached_content_token_count", None) if usage else None
        if cached and input_tokens:
            cache_hit_ratio = round(min(1.0, cached / input_tokens), 3)

        logger.info(
            "gemini_generate_ok",
            model=model,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            duration_ms=duration_ms,
            attempts=attempt_count,
            estimated_cost_usd=str(cost),
        )

        return GenerateResult(
            text=text,
            data=parsed,
            model=model,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost_usd=cost,
            duration_ms=duration_ms,
            cache_hit_ratio=cache_hit_ratio,
            raw=response,
        )

    async def stream(
        self,
        *,
        model: str,
        contents: str | list[Any],
        system_instruction: str | None = None,
        response_mime_type: str | None = None,
        max_output_tokens: int | None = None,
        temperature: float | None = None,
    ) -> AsyncIterator[Any]:
        """Yield streaming chunks from Gemini. Caller drives consumption."""

        if self._client is None:
            raise AiServiceError("Gemini SDK not initialised")

        config: dict[str, Any] = {}
        if system_instruction:
            config["system_instruction"] = system_instruction
        if temperature is not None:
            config["temperature"] = temperature
        if max_output_tokens is not None:
            config["max_output_tokens"] = max_output_tokens
        if response_mime_type:
            config["response_mime_type"] = response_mime_type

        try:
            started = time.perf_counter()
            with gemini_span(model, "generate_content_stream"):
                stream = self._client.aio.models.generate_content_stream(
                    model=model,
                    contents=contents,
                    config=config or None,
                )
                async for chunk in stream:
                    yield chunk
            record_gemini_call(
                model,
                "generate_content_stream",
                int((time.perf_counter() - started) * 1000),
            )
        except httpx.TimeoutException as e:
            raise AiUpstreamTimeoutError("Gemini streaming call timed out") from e


def _extract_text(response: Any) -> str:
    """Pull concatenated text out of a Gemini response, regardless of shape."""
    text = getattr(response, "text", None)
    if isinstance(text, str) and text:
        return text
    candidates = getattr(response, "candidates", None) or []
    out: list[str] = []
    for cand in candidates:
        content = getattr(cand, "content", None)
        parts = getattr(content, "parts", None) if content else None
        for part in parts or []:
            value = getattr(part, "text", None)
            if isinstance(value, str):
                out.append(value)
    return "".join(out)


def _extract_block_reason(response: Any) -> str | None:
    feedback = getattr(response, "prompt_feedback", None)
    if feedback is None:
        return None
    reason = getattr(feedback, "block_reason", None)
    if not reason:
        return None
    # SDK enum-like; coerce to a stable string.
    name = getattr(reason, "name", None)
    return str(name or reason)


# Module-level singleton — instantiated lazily on first request.
_singleton: GeminiClient | None = None


def get_gemini_client() -> GeminiClient:
    global _singleton
    if _singleton is None:
        _singleton = GeminiClient()
    return _singleton


def reset_gemini_client_for_tests() -> None:
    """Test helper: drop the cached client so a fresh one picks up patches."""
    global _singleton
    _singleton = None
