"""Per-model pricing sanity checks."""

from __future__ import annotations

from decimal import Decimal

from app.services.cost import cost_from_usage_metadata, estimate_cost_usd


def test_flash_pricing_input_only() -> None:
    # 1M input tokens × $0.30 = $0.30.
    assert estimate_cost_usd("gemini-2.5-flash", 1_000_000, 0) == Decimal("0.300000")


def test_pro_pricing_in_and_out() -> None:
    # 100K in × $1.25/M = $0.125; 50K out × $10/M = $0.50; total $0.625.
    assert estimate_cost_usd("gemini-2.5-pro", 100_000, 50_000) == Decimal("0.625000")


def test_unknown_model_falls_back_to_flash() -> None:
    expected = estimate_cost_usd("gemini-2.5-flash", 1_000, 1_000)
    assert estimate_cost_usd("gemini-totally-fake", 1_000, 1_000) == expected


def test_usage_metadata_dict() -> None:
    input_tokens, output_tokens, cost = cost_from_usage_metadata(
        "gemini-2.5-flash",
        {"prompt_token_count": 1234, "candidates_token_count": 5678},
    )
    assert input_tokens == 1234
    assert output_tokens == 5678
    assert cost > Decimal("0")
