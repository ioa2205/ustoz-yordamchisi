from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_v1_health() -> None:
    response = client.get("/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_v1_live() -> None:
    response = client.get("/v1/health/live")
    assert response.status_code == 200


def test_v1_ready() -> None:
    response = client.get("/v1/health/ready")
    assert response.status_code == 200


def test_legacy_health_alias() -> None:
    response = client.get("/health")
    assert response.status_code == 200
