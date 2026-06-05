"""FastAPI application entrypoint."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.responses import ORJSONResponse

from .config import get_settings
from .logging import configure_logging
from .middleware.exception_handler import install_exception_handlers
from .middleware.logging import AccessLogMiddleware
from .middleware.request_id import RequestIdMiddleware
from .middleware.shared_secret import SharedSecretMiddleware
from .observability import init_otel
from .routers import (
    analytics,
    assessment,
    chat,
    health,
    lesson,
    resource,
    transcription,
    usage,
)


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()

    app = FastAPI(
        title="Ustoz Yordamchisi AI Service",
        version="0.1.0",
        default_response_class=ORJSONResponse,
        # OpenAPI lives at /openapi.json so backend codegen can pull it.
        openapi_url="/openapi.json",
        docs_url="/docs" if not settings.is_production else None,
        redoc_url=None,
    )
    init_otel(app)

    # Middleware order — Starlette runs middleware top-down on request and
    # bottom-up on response, so install access-log first (outermost) and
    # request-id last (innermost) so request-id is bound before anything logs.
    app.add_middleware(AccessLogMiddleware)
    app.add_middleware(SharedSecretMiddleware)
    app.add_middleware(RequestIdMiddleware)

    install_exception_handlers(app)

    # Versioned API. Health stays under /v1/health for consistency; the
    # shared-secret middleware exempts /v1/health and /health prefixes.
    app.include_router(health.router, prefix="/v1")
    app.include_router(lesson.router, prefix="/v1")
    app.include_router(usage.router, prefix="/v1")
    app.include_router(resource.router, prefix="/v1")
    app.include_router(assessment.router, prefix="/v1")
    app.include_router(analytics.router, prefix="/v1")
    app.include_router(transcription.router, prefix="/v1")
    app.include_router(transcription.summary_router, prefix="/v1")
    app.include_router(chat.router, prefix="/v1")

    # Legacy /health alias for the Phase 0 stub. Drop in Phase 22.
    app.include_router(health.router)

    return app


app = create_app()
