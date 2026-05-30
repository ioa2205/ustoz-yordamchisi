"""Internal shared-secret auth.

Every request except the health probes must present `x-internal-token` whose
value matches `AI_INTERNAL_TOKEN` (or `AI_INTERNAL_TOKEN_NEXT` during rotation).
Comparison is constant-time.
"""

from __future__ import annotations

import hmac
from collections.abc import Awaitable, Callable
from typing import Iterable

import orjson
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from ..config import get_settings

INTERNAL_TOKEN_HEADER = "x-internal-token"

# Health probes must be reachable without the shared secret so platform
# load-balancers (Fly, Cloudflare) can liveness/readiness check the pod.
EXEMPT_PREFIXES: tuple[str, ...] = ("/v1/health", "/health")


def _orjson_response(status: int, body: dict, request_id: str | None) -> Response:
    payload = orjson.dumps(body)
    headers: dict[str, str] = {"content-type": "application/json"}
    if request_id:
        headers["x-request-id"] = request_id
    return Response(content=payload, status_code=status, headers=headers)


def _is_valid(presented: str, accepted: Iterable[str]) -> bool:
    presented_bytes = presented.encode("utf-8")
    for token in accepted:
        if hmac.compare_digest(presented_bytes, token.encode("utf-8")):
            return True
    return False


class SharedSecretMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        path = request.url.path
        if any(path == p or path.startswith(p + "/") for p in EXEMPT_PREFIXES):
            return await call_next(request)

        settings = get_settings()
        accepted = settings.accepted_internal_tokens()
        request_id = getattr(request.state, "request_id", None)

        if not accepted:
            # Misconfigured. Refuse to accept anything rather than no-op.
            return _orjson_response(
                503,
                {
                    "error": {
                        "code": "SERVICE_UNAVAILABLE",
                        "message": "AI service is not configured (missing AI_INTERNAL_TOKEN)",
                        "requestId": request_id,
                    }
                },
                request_id,
            )

        presented = request.headers.get(INTERNAL_TOKEN_HEADER) or ""
        if not presented or not _is_valid(presented, accepted):
            return _orjson_response(
                401,
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Invalid or missing internal token",
                        "requestId": request_id,
                    }
                },
                request_id,
            )

        return await call_next(request)
