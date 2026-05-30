"""Per-request access logging middleware.

Emits a single structured `request_completed` line with timing + route. Heavier
per-call fields (model, prompt_version, tokens) are bound by handlers via
`bind_contextvars` so they appear in the same line.
"""

from __future__ import annotations

import time
from collections.abc import Awaitable, Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from ..logging import get_logger

logger = get_logger("ai_service.http")


class AccessLogMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        start = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            return response
        finally:
            duration_ms = int((time.perf_counter() - start) * 1000)
            logger.info(
                "request_completed",
                endpoint=request.url.path,
                status=status_code,
                duration_ms=duration_ms,
            )
