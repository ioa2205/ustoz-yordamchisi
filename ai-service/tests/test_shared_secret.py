"""Shared-secret middleware contract."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_is_exempt() -> None:
    response = client.get("/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_legacy_health_alias_is_exempt() -> None:
    # Keeps the Phase 0 deployment manifests working until Phase 22.
    response = client.get("/health")
    assert response.status_code == 200


def test_missing_internal_token_rejected() -> None:
    response = client.post(
        "/v1/usage/estimate",
        json={"model": "auto", "inputTokens": 100},
    )
    assert response.status_code == 401
    body = response.json()
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert "requestId" in body["error"]


def test_wrong_internal_token_rejected() -> None:
    response = client.post(
        "/v1/usage/estimate",
        headers={"x-internal-token": "wrong-token"},
        json={"model": "auto", "inputTokens": 100},
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"


def test_correct_internal_token_allows_request() -> None:
    response = client.post(
        "/v1/usage/estimate",
        headers={"x-internal-token": "test-internal-token"},
        json={"model": "flash", "inputTokens": 1000, "outputTokens": 500},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["inputTokens"] == 1000
    assert body["outputTokens"] == 500
    # Cost > 0 with our flash pricing (input 0.30 / 1M + output 2.50 / 1M).
    assert float(body["estimatedCostUsd"]) > 0


def test_request_id_is_echoed() -> None:
    response = client.get(
        "/v1/health", headers={"x-request-id": "01HXXXXXXXXXXXXXXXXXXXXXXX"}
    )
    assert response.headers.get("x-request-id") == "01HXXXXXXXXXXXXXXXXXXXXXXX"
