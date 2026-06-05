"""Normalize every exception into the canonical NestJS-shaped envelope.

Envelope shape (mirrors `backend/src/common/filters/http-exception.filter.ts`):

    {
      "error": {
        "code": "...",          # ErrorCode-string
        "message": "...",
        "details": ...,         # optional
        "requestId": "...",
        "documentationUrl": "https://docs.ustoz-yordamchisi.uz/errors/<code>"
      }
    }
"""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import ORJSONResponse

from ..logging import get_logger

logger = get_logger(__name__)

DOC_BASE = "https://docs.ustoz-yordamchisi.uz/errors/"


class AiServiceError(Exception):
    """Base for typed AI-service errors that map to a known code+status."""

    code: str = "INTERNAL_ERROR"
    status_code: int = 500
    http_message: str | None = None

    def __init__(self, message: str, *, details: object | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details


class AiUpstreamTimeoutError(AiServiceError):
    code = "AI_UPSTREAM_TIMEOUT"
    status_code = 504


class AiRateLimitedError(AiServiceError):
    code = "AI_RATE_LIMITED"
    status_code = 429


class AiInvalidOutputError(AiServiceError):
    code = "AI_INVALID_OUTPUT"
    status_code = 502


class AiContentFilteredError(AiServiceError):
    code = "AI_CONTENT_FILTERED"
    status_code = 422


class AiBudgetExceededError(AiServiceError):
    code = "AI_BUDGET_EXCEEDED"
    status_code = 429


class AiValidationError(AiServiceError):
    code = "VALIDATION_ERROR"
    status_code = 400


def _envelope(
    code: str,
    message: str,
    request_id: str | None,
    details: object | None = None,
) -> dict:
    body: dict = {
        "code": code,
        "message": message,
        "requestId": request_id,
        "documentationUrl": f"{DOC_BASE}{code}",
    }
    if details is not None:
        body["details"] = details
    return {"error": body}


def install_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AiServiceError)
    async def handle_ai_error(request: Request, exc: AiServiceError) -> ORJSONResponse:
        rid = getattr(request.state, "request_id", None)
        logger.warning(
            "ai_service_error",
            code=exc.code,
            status=exc.status_code,
            message=exc.message,
        )
        return ORJSONResponse(
            status_code=exc.status_code,
            content=_envelope(exc.code, exc.message, rid, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation(
        request: Request, exc: RequestValidationError
    ) -> ORJSONResponse:
        rid = getattr(request.state, "request_id", None)
        return ORJSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=_envelope(
                "VALIDATION_ERROR",
                "Invalid input",
                rid,
                details=exc.errors(),
            ),
        )

    @app.exception_handler(HTTPException)
    async def handle_http(request: Request, exc: HTTPException) -> ORJSONResponse:
        rid = getattr(request.state, "request_id", None)
        code = _http_status_to_code(exc.status_code)
        message: str
        details: object | None = None
        if isinstance(exc.detail, dict):
            code = str(exc.detail.get("code", code))
            message = str(exc.detail.get("message", "HTTP error"))
            details = exc.detail.get("details")
        else:
            message = str(exc.detail) if exc.detail else "HTTP error"
        return ORJSONResponse(
            status_code=exc.status_code,
            content=_envelope(code, message, rid, details),
        )

    @app.exception_handler(Exception)
    async def handle_unknown(request: Request, exc: Exception) -> ORJSONResponse:
        rid = getattr(request.state, "request_id", None)
        logger.error("unhandled_exception", error=str(exc), exc_info=exc)
        return ORJSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_envelope(
                "INTERNAL_ERROR",
                "Internal server error",
                rid,
            ),
        )


def _http_status_to_code(s: int) -> str:
    return {
        400: "VALIDATION_ERROR",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        409: "CONFLICT",
        422: "BUSINESS_RULE_VIOLATION",
        429: "RATE_LIMITED",
        503: "SERVICE_UNAVAILABLE",
        504: "UPSTREAM_TIMEOUT",
    }.get(s, "INTERNAL_ERROR" if s >= 500 else "BUSINESS_RULE_VIOLATION")
