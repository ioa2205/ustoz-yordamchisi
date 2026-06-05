"""OpenTelemetry setup and AI-service custom metrics."""

from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from fastapi import FastAPI
from opentelemetry import metrics, trace
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

_initialized = False
_instruments: dict[str, Any] | None = None


def init_otel(app: FastAPI) -> None:
    """Register OTLP exporters and request/client instrumentation once."""

    global _initialized
    if _initialized or os.getenv("OTEL_SDK_DISABLED", "").lower() == "true":
        return
    _initialized = True

    endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "").rstrip("/")
    headers = _parse_headers(os.getenv("OTEL_EXPORTER_OTLP_HEADERS", ""))
    resource = Resource.create({"service.name": os.getenv("SERVICE_NAME", "ai-service")})

    if endpoint:
        tracer_provider = TracerProvider(resource=resource)
        tracer_provider.add_span_processor(
            BatchSpanProcessor(
                OTLPSpanExporter(
                    endpoint=os.getenv(
                        "OTEL_EXPORTER_OTLP_TRACES_ENDPOINT",
                        f"{endpoint}/v1/traces",
                    ),
                    headers=headers,
                )
            )
        )
        trace.set_tracer_provider(tracer_provider)

        metric_reader = PeriodicExportingMetricReader(
            OTLPMetricExporter(
                endpoint=os.getenv(
                    "OTEL_EXPORTER_OTLP_METRICS_ENDPOINT",
                    f"{endpoint}/v1/metrics",
                ),
                headers=headers,
            ),
            export_interval_millis=30_000,
        )
        metrics.set_meter_provider(MeterProvider(resource=resource, metric_readers=[metric_reader]))

    FastAPIInstrumentor.instrument_app(app)
    HTTPXClientInstrumentor().instrument()


@contextmanager
def gemini_span(model: str, endpoint: str) -> Iterator[Any]:
    tracer = trace.get_tracer("ai-service.gemini")
    with tracer.start_as_current_span(
        f"gemini.{endpoint}",
        attributes={
            "gen_ai.system": "gemini",
            "gen_ai.request.model": model,
            "server.address": "generativelanguage.googleapis.com",
        },
    ) as span:
        yield span


def record_gemini_call(model: str, endpoint: str, duration_ms: int) -> None:
    _metrics()["call_duration"].record(duration_ms, {"model": model, "endpoint": endpoint})


def record_gemini_retry(model: str, reason: str) -> None:
    _metrics()["retry"].add(1, {"model": model, "reason": reason})


def record_gemini_content_filtered() -> None:
    _metrics()["content_filtered"].add(1)


def _metrics() -> dict[str, Any]:
    global _instruments
    if _instruments is None:
        meter = metrics.get_meter("ai-service")
        _instruments = {
            "call_duration": meter.create_histogram("gemini_call_duration_ms", unit="ms"),
            "retry": meter.create_counter("gemini_retry_total", unit="{retry}"),
            "content_filtered": meter.create_counter(
                "gemini_content_filtered_total",
                unit="{response}",
            ),
        }
    return _instruments


def _parse_headers(raw: str) -> dict[str, str]:
    headers: dict[str, str] = {}
    for item in raw.split(","):
        key, separator, value = item.strip().partition("=")
        if key and separator:
            headers[key] = value
    return headers
