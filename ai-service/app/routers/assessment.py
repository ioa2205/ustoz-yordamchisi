"""Assessment endpoints — stubs. Phase 8."""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/assessment", tags=["assessment"])


@router.post("/rubric")
async def create_rubric() -> dict:
    raise NotImplementedError("rubric endpoint — Phase 8")


@router.post("/assess-work")
async def assess_work() -> dict:
    raise NotImplementedError("assess-work endpoint — Phase 8")


@router.post("/batch-analysis")
async def batch_analysis() -> dict:
    raise NotImplementedError("batch-analysis endpoint — Phase 8")
