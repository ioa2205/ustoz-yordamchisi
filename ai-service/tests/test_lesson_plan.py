"""Lesson-plan endpoint: happy path, retry, content filter, JSON parse error.

Mocks the Gemini SDK at the `GeminiClient` level rather than the HTTP layer:
the SDK does not expose its httpx transport stably, and we already exercise
the retry / parse / filter branches independently in `GeminiClient`.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.middleware.exception_handler import (
    AiContentFilteredError,
    AiInvalidOutputError,
)
from app.services import gemini as gemini_module
from app.services.gemini import GenerateResult

HEADERS = {"x-internal-token": "test-internal-token", "content-type": "application/json"}

PAYLOAD = {
    "userId": "01HJXTESTUSER",
    "language": "en",
    "input": {
        "subject": "Math",
        "gradeLevel": "5",
        "topic": "Introduction to fractions",
        "durationMinutes": 45,
    },
    "options": {"model": "auto"},
}

VALID_PLAN: dict[str, Any] = {
    "title": "Introduction to fractions",
    "subject": "Math",
    "gradeLevel": "5",
    "durationMinutes": 45,
    "language": "en",
    "objectives": [
        "Identify the numerator and denominator of a fraction",
        "Represent simple fractions using visual models",
        "Compare two fractions with the same denominator",
    ],
    "materials": ["Whiteboard", "Fraction strips", "Student worksheets"],
    "activities": [
        {
            "title": "Warm-up: sharing a pizza",
            "durationMinutes": 5,
            "description": (
                "Pose the question of how to share a pizza fairly among 4 kids; collect ideas."
            ),
            "interaction": "discussion",
        },
        {
            "title": "Direct instruction",
            "durationMinutes": 15,
            "description": "Introduce the terms numerator and denominator with diagrams.",
            "interaction": "lecture",
        },
        {
            "title": "Guided practice",
            "durationMinutes": 15,
            "description": "Pairs use fraction strips to model fractions and compare them.",
            "interaction": "group",
        },
        {
            "title": "Exit ticket",
            "durationMinutes": 10,
            "description": "Each student writes three fractions and identifies parts.",
            "interaction": "assessment",
        },
    ],
    "homework": "Find three examples of fractions in everyday life.",
    "boardPlan": "Numerator / Denominator diagram with two examples.",
    "assessment": "Exit ticket scored 0-3.",
}


class FakeClient:
    """Stand-in for `GeminiClient` that records calls and returns canned data.

    `behavior` is either a fixed `GenerateResult` or a list of per-attempt
    callables; the list models a real GeminiClient's internal retry — the
    outermost `generate` keeps trying until it gets a result or runs out.
    """

    def __init__(self, behavior: Any) -> None:
        self._behavior: Any = behavior
        self.calls: list[dict[str, Any]] = []

    def resolve_model(self, choice: str) -> str:
        return "gemini-2.5-flash"

    async def generate(self, **kwargs: Any) -> GenerateResult:
        if isinstance(self._behavior, list):
            # Replay scripted attempts inside one generate() call so the
            # behaviour mirrors GeminiClient.generate's internal retry loop.
            last_exc: BaseException | None = None
            for step in self._behavior:
                self.calls.append(kwargs)
                try:
                    return await step()
                except Exception as e:  # noqa: BLE001 - test retry simulation
                    last_exc = e
            assert last_exc is not None
            raise last_exc
        self.calls.append(kwargs)
        if callable(self._behavior):
            return await self._behavior(len(self.calls), kwargs)
        return self._behavior


def _make_result(data: Any) -> GenerateResult:
    return GenerateResult(
        text="{}",
        data=data,
        model="gemini-2.5-flash",
        input_tokens=200,
        output_tokens=400,
        estimated_cost_usd=Decimal("0.001060"),
        duration_ms=42,
        cache_hit_ratio=None,
        raw=None,
    )


@pytest.fixture
def patched_client(monkeypatch: pytest.MonkeyPatch) -> FakeClient:
    fake = FakeClient(_make_result(VALID_PLAN))
    monkeypatch.setattr(gemini_module, "_singleton", fake)
    yield fake
    monkeypatch.setattr(gemini_module, "_singleton", None)


client = TestClient(app)


def test_happy_path(patched_client: FakeClient) -> None:
    response = client.post("/v1/lesson-plan", headers=HEADERS, json=PAYLOAD)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["data"]["title"] == "Introduction to fractions"
    assert len(body["data"]["activities"]) == 4
    assert body["meta"]["feature"] == "lesson_plan"
    assert body["meta"]["promptVersion"] == "lesson_plan/v2"
    assert body["meta"]["model"] == "gemini-2.5-flash"
    assert body["meta"]["inputTokens"] == 200
    assert body["meta"]["outputTokens"] == 400
    assert float(body["meta"]["estimatedCostUsd"]) > 0
    assert len(patched_client.calls) == 1


def test_retry_then_succeeds(monkeypatch: pytest.MonkeyPatch) -> None:
    """First underlying attempt raises 503, second returns a valid plan.

    Models GeminiClient's internal tenacity retry: lesson_service sees a
    single successful `generate()` call, but two attempts happen inside.
    """

    class FlakyError(Exception):
        status_code = 503

    async def fail_once() -> GenerateResult:
        raise FlakyError("upstream busy")

    async def succeed() -> GenerateResult:
        return _make_result(VALID_PLAN)

    fake = FakeClient([fail_once, succeed])
    monkeypatch.setattr(gemini_module, "_singleton", fake)
    try:
        response = client.post("/v1/lesson-plan", headers=HEADERS, json=PAYLOAD)
        assert response.status_code == 200, response.text
        assert len(fake.calls) == 2
    finally:
        monkeypatch.setattr(gemini_module, "_singleton", None)


def test_content_filtered(monkeypatch: pytest.MonkeyPatch) -> None:
    async def behavior(_attempt: int, _kwargs: dict) -> GenerateResult:
        raise AiContentFilteredError(
            "Prompt was filtered by Gemini content policy",
            details={"reason": "SAFETY"},
        )

    fake = FakeClient(behavior)
    monkeypatch.setattr(gemini_module, "_singleton", fake)
    try:
        response = client.post("/v1/lesson-plan", headers=HEADERS, json=PAYLOAD)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "AI_CONTENT_FILTERED"
    finally:
        monkeypatch.setattr(gemini_module, "_singleton", None)


def test_invalid_output_when_parsed_fails_schema(monkeypatch: pytest.MonkeyPatch) -> None:
    """When Gemini returns JSON that violates the schema, we 502."""

    bad_plan = {**VALID_PLAN, "activities": [{"title": "missing fields"}]}
    fake = FakeClient(_make_result(bad_plan))
    monkeypatch.setattr(gemini_module, "_singleton", fake)
    try:
        response = client.post("/v1/lesson-plan", headers=HEADERS, json=PAYLOAD)
        assert response.status_code == 502
        assert response.json()["error"]["code"] == "AI_INVALID_OUTPUT"
    finally:
        monkeypatch.setattr(gemini_module, "_singleton", None)


def test_invalid_output_when_json_unparseable(monkeypatch: pytest.MonkeyPatch) -> None:
    """When the SDK returns un-parseable JSON, the client raises AI_INVALID_OUTPUT."""

    async def behavior(_attempt: int, _kwargs: dict) -> GenerateResult:
        raise AiInvalidOutputError(
            "Gemini returned non-JSON output despite JSON mode",
            details={"snippet": "garbled"},
        )

    fake = FakeClient(behavior)
    monkeypatch.setattr(gemini_module, "_singleton", fake)
    try:
        response = client.post("/v1/lesson-plan", headers=HEADERS, json=PAYLOAD)
        assert response.status_code == 502
        assert response.json()["error"]["code"] == "AI_INVALID_OUTPUT"
    finally:
        monkeypatch.setattr(gemini_module, "_singleton", None)
