"""Request ID middleware.

Either propagates an inbound `x-request-id` or mints a ULID-like ID. Binds the
ID into the structlog context so every log emitted while handling the request
includes it.
"""

from __future__ import annotations

import secrets
import time
from collections.abc import Awaitable, Callable

from opentelemetry import trace
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from ..logging import bind_contextvars, clear_contextvars

REQUEST_ID_HEADER = "x-request-id"

_CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def _ulid_like() -> str:
    """ULID-compatible 26-char string. Crockford base32, monotonic-ish."""
    ts = int(time.time() * 1000)
    ts_part = ""
    for _ in range(10):
        ts_part = _CROCKFORD[ts & 0x1F] + ts_part
        ts >>= 5
    rand_bytes = secrets.token_bytes(10)
    rand_int = int.from_bytes(rand_bytes, "big")
    rand_part = ""
    for _ in range(16):
        rand_part = _CROCKFORD[rand_int & 0x1F] + rand_part
        rand_int >>= 5
    return ts_part + rand_part


class RequestIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        incoming = request.headers.get(REQUEST_ID_HEADER)
        request_id = incoming if incoming else _ulid_like()
        request.state.request_id = request_id
        trace.get_current_span().set_attribute("request.id", request_id)

        clear_contextvars()
        bind_contextvars(
            request_id=request_id,
            method=request.method,
            path=request.url.path,
        )
        try:
            response = await call_next(request)
        finally:
            # Always clear so a long-lived worker doesn't leak across requests.
            clear_contextvars()
        response.headers[REQUEST_ID_HEADER] = request_id
        return response
