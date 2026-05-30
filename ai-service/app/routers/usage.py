"""Pre-call cost estimate."""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from ..services.cost import estimate_cost_usd
from ..services.gemini import get_gemini_client

router = APIRouter(prefix="/usage", tags=["usage"])


class EstimateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    model: str = Field(..., description="Gemini model id or `auto`/`flash`/`reasoning`/`image`")
    input_tokens: int = Field(..., ge=0, alias="inputTokens")
    output_tokens: int = Field(0, ge=0, alias="outputTokens")


class EstimateResponse(BaseModel):
    model: str
    estimated_cost_usd: Decimal = Field(..., alias="estimatedCostUsd")
    input_tokens: int = Field(..., alias="inputTokens")
    output_tokens: int = Field(..., alias="outputTokens")


@router.post("/estimate", response_model=EstimateResponse)
async def estimate(body: EstimateRequest) -> EstimateResponse:
    resolved = get_gemini_client().resolve_model(body.model)
    cost = estimate_cost_usd(resolved, body.input_tokens, body.output_tokens)
    return EstimateResponse(
        model=resolved,
        estimatedCostUsd=cost,
        inputTokens=body.input_tokens,
        outputTokens=body.output_tokens,
    )
