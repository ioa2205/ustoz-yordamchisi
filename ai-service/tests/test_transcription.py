from __future__ import annotations

import base64

from fastapi.testclient import TestClient

from app.main import create_app
from app.routers.transcription import reset_transcription_state_for_tests


def _client() -> TestClient:
    reset_transcription_state_for_tests()
    return TestClient(create_app())


def test_chunk_text_round_trip() -> None:
    client = _client()
    headers = {"x-internal-token": "test-internal-token"}

    start = client.post(
        "/v1/transcription/start",
        json={"sessionId": "s1", "userId": "u1"},
        headers=headers,
    )
    assert start.status_code == 200
    token = start.json()["sessionToken"]

    chunk = client.post(
        "/v1/transcription/chunk",
        json={
            "sessionToken": token,
            "sessionId": "s1",
            "userId": "u1",
            "sequence": 7,
            "mimeType": "audio/webm",
            "base64": base64.b64encode(b"hello class").decode("ascii"),
        },
        headers=headers,
    )
    assert chunk.status_code == 200
    assert chunk.json() == {
        "text": "hello class",
        "isFinal": True,
        "startMs": 7000,
        "endMs": 8000,
        "speakerLabel": "unknown",
    }


def test_closed_session_rejects_further_chunks() -> None:
    client = _client()
    headers = {"x-internal-token": "test-internal-token"}
    token = client.post(
        "/v1/transcription/start",
        json={"sessionId": "s1", "userId": "u1"},
        headers=headers,
    ).json()["sessionToken"]

    end = client.post(
        "/v1/transcription/end",
        json={"sessionToken": token, "sessionId": "s1", "userId": "u1"},
        headers=headers,
    )
    assert end.status_code == 200

    chunk = client.post(
        "/v1/transcription/chunk",
        json={
            "sessionToken": token,
            "sessionId": "s1",
            "userId": "u1",
            "sequence": 1,
            "mimeType": "audio/webm",
            "base64": base64.b64encode(b"late").decode("ascii"),
        },
        headers=headers,
    )
    assert chunk.status_code == 400
    assert chunk.json()["error"]["code"] == "VALIDATION_ERROR"
