"""Classroom/student analytics endpoints — stubs. Phase 9."""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.post("/class")
async def analyze_class() -> dict:
    raise NotImplementedError("analyze-class endpoint — Phase 9")


@router.post("/student")
async def analyze_student() -> dict:
    raise NotImplementedError("analyze-student endpoint — Phase 9")


@router.post("/parent-message")
async def parent_message() -> dict:
    raise NotImplementedError("parent-message endpoint — Phase 9")


@router.post("/morning-briefing")
async def morning_briefing() -> dict:
    raise NotImplementedError("morning-briefing endpoint — Phase 9")


@router.post("/intervention-suggestions")
async def intervention_suggestions() -> dict:
    raise NotImplementedError("intervention-suggestions endpoint — Phase 9")


@router.post("/learning-goals")
async def learning_goals() -> dict:
    raise NotImplementedError("learning-goals endpoint — Phase 9")
