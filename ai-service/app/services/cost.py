"""Per-model pricing table + cost estimator.

Source: https://ai.google.dev/gemini-api/docs/pricing  (checked 2026-05-17)

Prices are USD per 1 M tokens. We model only the two tiers we use today; new
models drop in by adding a row. If we get a usage record for a model not in
the table we log it and fall back to the flash price so we never silently
discard cost.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from ..logging import get_logger

logger = get_logger(__name__)

_MILLION = Decimal("1000000")


@dataclass(frozen=True)
class ModelPricing:
    model: str
    input_per_million: Decimal
    output_per_million: Decimal


# NOTE: Keep entries sorted by family; the first prefix match wins.
PRICING: tuple[ModelPricing, ...] = (
    ModelPricing("gemini-2.5-pro", Decimal("1.25"), Decimal("10.00")),
    ModelPricing("gemini-2.5-flash", Decimal("0.30"), Decimal("2.50")),
    ModelPricing("gemini-2.5-flash-lite", Decimal("0.10"), Decimal("0.40")),
    ModelPricing("gemini-2.5-flash-image-preview", Decimal("0.30"), Decimal("2.50")),
    # Legacy aliases used by the old service — kept so callers can roll over.
    ModelPricing("gemini-3-pro-preview", Decimal("1.25"), Decimal("10.00")),
    ModelPricing("gemini-3-flash-preview", Decimal("0.30"), Decimal("2.50")),
    ModelPricing("gemini-3-pro-image-preview", Decimal("0.30"), Decimal("2.50")),
)

_FALLBACK = PRICING[1]  # flash


def _lookup(model: str) -> ModelPricing:
    for row in PRICING:
        if model == row.model or model.startswith(row.model):
            return row
    logger.warning("unknown_model_pricing", model=model, fallback=_FALLBACK.model)
    return _FALLBACK


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> Decimal:
    pricing = _lookup(model)
    in_cost = (Decimal(input_tokens) * pricing.input_per_million) / _MILLION
    out_cost = (Decimal(output_tokens) * pricing.output_per_million) / _MILLION
    total = (in_cost + out_cost).quantize(Decimal("0.000001"))
    return total


def cost_from_usage_metadata(model: str, usage_metadata: Any) -> tuple[int, int, Decimal]:
    """Extract token counts + cost from a Gemini `usage_metadata` object.

    Accepts either the SDK object (has attribute accessors) or a plain dict
    (test fixtures). Missing fields default to 0.
    """

    def _get(key: str) -> int:
        if usage_metadata is None:
            return 0
        if isinstance(usage_metadata, dict):
            value = usage_metadata.get(key)
        else:
            value = getattr(usage_metadata, key, None)
        return int(value) if value is not None else 0

    input_tokens = _get("prompt_token_count")
    output_tokens = _get("candidates_token_count")
    return input_tokens, output_tokens, estimate_cost_usd(model, input_tokens, output_tokens)
