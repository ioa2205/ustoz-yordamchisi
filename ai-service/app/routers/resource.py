"""Resource generation endpoints — stubs.

The surface is declared so OpenAPI codegen sees it; bodies raise
`NotImplementedError` and bubble out as 501 via the exception handler.
Phase 7 fills these in alongside the content backend.
"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/resource", tags=["resource"])


@router.post("")
async def create_resource() -> dict:
    raise NotImplementedError("resource endpoint — Phase 7")


@router.post("/presentation")
async def create_presentation() -> dict:
    raise NotImplementedError("presentation endpoint — Phase 7")


@router.post("/visual-board")
async def create_visual_board() -> dict:
    raise NotImplementedError("visual-board endpoint — Phase 7")
