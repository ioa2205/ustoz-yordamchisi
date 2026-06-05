"""Test fixtures.

Sets safe defaults for required env vars so `Settings()` does not blow up. Each
test that exercises the shared-secret middleware uses these tokens.
"""

from __future__ import annotations

import os

import pytest

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("AI_INTERNAL_TOKEN", "test-internal-token")
os.environ.setdefault("GEMINI_API_KEY", "test-key-not-used")
os.environ.setdefault("OTEL_SDK_DISABLED", "true")

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()


@pytest.fixture(autouse=True)
def _reset_settings_cache() -> None:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()
