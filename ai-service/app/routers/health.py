"""Liveness / readiness endpoints. Exempt from the shared-secret middleware."""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/live")
async def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
async def ready() -> dict[str, str]:
    # Phase 20 adds richer readiness probes (model warm-up, Gemini ping).
    return {"status": "ok"}
