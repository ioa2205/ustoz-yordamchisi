# Phase 20 — Observability (OTel + Sentry + Grafana + pino + dashboards)

> Token cost: **medium** (~40–60k).

## Prerequisites
- Phases completed: 0–19.
- Required env vars: `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `LOG_LEVEL`, `GRAFANA_CLOUD_*` (instance ID, API key — used by Loki/Mimir/Tempo).

## Context for fresh session

Architecture reference: §11. Each phase wrote structured logs; OTel and Sentry SDKs are installed as deps in Phase 0 but configured as no-ops. This phase makes them real and ships the dashboards.

## Goal
- Every backend request has an OTel span; spans propagate to Python AI service via W3C traceparent.
- Sentry captures backend + frontend errors with environment, release, requestId tags.
- Pino logs ship to Loki via Grafana Cloud's HTTP push (or via promtail on Fly machines).
- Three Grafana dashboards published as JSON in `infrastructure/grafana/`:
  1. **System** — latency, RPS, error rate, DB pool, Redis ops/sec.
  2. **AI** — cost/hour, tokens/hour, p50/p95 latency by model, error breakdown.
  3. **Real-time** — active scribe sessions, audio-chunk drop rate, presence count.
- One alert per critical SLO (architecture §11 alerts list).

## Deliverables (checklist)

### Backend OTel
- [ ] [`packages/observability/src/otel.ts`](../packages/observability/src/otel.ts) — initializes `NodeSDK` with `OTLPTraceExporter` and `OTLPMetricExporter`. Instrumentations: `HttpInstrumentation`, `FastifyInstrumentation`, `PrismaInstrumentation`, `IORedisInstrumentation`, `BullMQInstrumentation` (custom — see below), `UndiciInstrumentation`.
- [ ] Call `initOtel({ serviceName: 'backend' })` *before* importing Nest in `backend/src/main.ts`. Order matters; otherwise hooks miss.
- [ ] Custom BullMQ instrumentation: wrap producer `add` and worker `process` to emit spans with `messaging.system: bullmq`, `messaging.destination: <queue>`.
- [ ] Custom Socket.io instrumentation: span per event handler with `messaging.system: socketio`.

### AI service OTel
- [ ] [`ai-service/app/observability.py`](../ai-service/app/observability.py) — `init_otel()` similar shape; OTel auto-instrumentation for FastAPI and httpx; manual spans around Gemini calls.

### Frontend Sentry + OTel
- [ ] [`frontend/sentry.client.config.ts`](../frontend/sentry.client.config.ts), `sentry.server.config.ts`, `sentry.edge.config.ts` — standard Sentry init with `tracesSampleRate: 0.1`, environment from `NEXT_PUBLIC_ENV`.
- [ ] `@sentry/nextjs` integration via `withSentryConfig` in `next.config.ts`.
- [ ] Browser OTel optional; deferred unless we ship a meaningful number of client-side spans worth correlating. For v1, Sentry breadcrumbs are enough.

### Metrics
- [ ] Custom metrics exposed by backend in OTel (NOT Prometheus pull):
  - `ai_request_duration_ms{feature, model, status}` (histogram)
  - `ai_tokens_consumed_total{feature, kind}` (counter)
  - `ai_estimated_cost_usd_total{feature}` (counter)
  - `bullmq_job_duration_ms{queue, status}` (histogram)
  - `bullmq_dead_letter_total{queue, reason}` (counter)
  - `scribe_active_sessions` (gauge — periodic poll from Redis)
  - `scribe_audio_chunk_drop_total` (counter)
  - `db_pool_in_use` (gauge from Prisma)
- [ ] AI service exposes:
  - `gemini_call_duration_ms{model, endpoint}` (histogram)
  - `gemini_retry_total{model, reason}` (counter)
  - `gemini_content_filtered_total` (counter)

### Logging
- [ ] [`packages/observability/src/logger.ts`](../packages/observability/src/logger.ts) — already exists (Phase 0). Add:
  - `transport: { target: 'pino-loki' }` in production with Grafana Cloud Loki URL + basic auth.
  - In development: `pino-pretty`.
- [ ] Logs include OTel traceId / spanId so Loki ↔ Tempo cross-link works.
- [ ] Redact list (already in Phase 0): authorization headers, password fields, token fields. Confirm complete.

### Sentry tags
- [ ] Backend `HttpExceptionFilter` (Phase 2) now also calls `Sentry.captureException` for 5xx with `extra: { requestId, route, userId }` and `tags: { errorCode }`.
- [ ] Frontend `error.tsx` boundaries call `Sentry.captureException` with the same tags.

### Releases
- [ ] CI tags each deploy with `git rev-parse --short HEAD`; injects as `SENTRY_RELEASE` env var. Source maps uploaded on FE build.

### Dashboards (JSON, version-controlled)
- [ ] [`infrastructure/grafana/system.json`](../infrastructure/grafana/system.json) — RPS, latency p50/p95/p99, 4xx/5xx rate, DB pool, Redis ops, by service.
- [ ] [`infrastructure/grafana/ai.json`](../infrastructure/grafana/ai.json) — cost rate (USD/hr), tokens/hr, model split, error split.
- [ ] [`infrastructure/grafana/realtime.json`](../infrastructure/grafana/realtime.json) — active scribe sessions, audio chunk rate, drop rate, presence.
- [ ] Import via Grafana API in a `scripts/grafana-sync.sh`.

### Alerts
- [ ] [`infrastructure/grafana/alerts/`](../infrastructure/grafana/alerts/) — Grafana-as-code:
  - `5xx_rate > 1% over 5m` → page.
  - `p95_ai_request_duration_ms > 30s sustained 10m` → warn.
  - `bullmq_dead_letter_total > 0 over 5m` → warn.
  - `ai_estimated_cost_usd_rate > $50/hr` → warn.
  - `db_pool_in_use > 80% sustained 5m` → warn.
  - `scribe_audio_chunk_drop_rate > 1% over 5m` → warn.
- [ ] Notification channels: email + Slack (or just email if no Slack workspace).

### Documentation
- [ ] [`docs/observability.md`](../docs/observability.md) — "where do I find X?" reference:
  - "User reported a slow lesson generation" → Tempo by requestId → spans show Gemini call took 28s.
  - "Why is the gradebook page slow?" → Loki for slow-query logs.
  - "Why didn't my email arrive?" → search `email` queue jobs for the user's id.

## Implementation guidance

- **OTel init order** is fragile. Do it as the first line of `main.ts`, before any import that pulls in `http` or `prisma`.
- **Sampling**: 100 % traces in dev, 10 % in prod (architecture-aligned). AI endpoints 50 % because they're rare and important.
- **Cost telemetry** is a feature, not just a metric: surface `ai_estimated_cost_usd_total` in the admin dashboard (Phase 14+ admin extension) so the owner can see daily spend.
- **PII in spans**: never put user emails or names in span attributes. Use `userId` only.
- **Test mode**: tests disable OTel exporters via env (`OTEL_SDK_DISABLED=true`). Otherwise CI pings Grafana endpoints with garbage data.

## Success criteria (verification commands)

```bash
# Boot with observability env vars set
pnpm dev
# Trigger a few API calls; trigger an error (e.g. 401).
# 1. Open Sentry → see the error with requestId + tags.
# 2. Open Grafana Tempo → search by requestId → see the trace.
# 3. Open Grafana Loki → query {service="backend"} → see structured logs with traceId.
# 4. Open Grafana Mimir → see custom metrics.
# 5. Open the three dashboards; data appears.

# Alert fire test (manual)
# Generate enough 5xx errors to trip the rate alert; observe email/slack notification.
```

## Anti-goals
- Do not implement an analytics product like Mixpanel. PostHog optional later.
- Do not add OTel agents to user browsers. Sentry breadcrumbs are enough for v1.

## Handoff to next phase
Observability is real. Phase 21 hardens security.
