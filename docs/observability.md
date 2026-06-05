# Observability

The backend and AI service export traces and metrics with OTLP. Backend logs go
to Grafana Cloud Loki in production through `pino-loki`. Frontend and backend
exceptions go to Sentry.

## Configuration

Set these secrets in the deployment environment:

| Variable | Purpose |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Grafana Cloud OTLP base URL. The apps append `/v1/traces` and `/v1/metrics`. |
| `OTEL_EXPORTER_OTLP_HEADERS` | Grafana Cloud OTLP auth headers in `key=value,key=value` form. |
| `GRAFANA_LOKI_URL` | Grafana Cloud Loki base URL. |
| `GRAFANA_LOKI_USERNAME` | Loki basic-auth username. |
| `GRAFANA_LOKI_API_KEY` | Loki basic-auth API key. |
| `SENTRY_DSN` | Server-side Sentry DSN. |
| `NEXT_PUBLIC_SENTRY_DSN` | Browser-safe frontend Sentry DSN. |
| `SENTRY_RELEASE` | Deploy release from `git rev-parse --short HEAD`. |
| `NEXT_PUBLIC_SENTRY_RELEASE` | Browser copy of the same release. |

Tests set `OTEL_SDK_DISABLED=true` so CI never exports local telemetry.

## Dashboards

Run `scripts/grafana-sync.sh` with `GRAFANA_URL`, `GRAFANA_API_TOKEN`, and
`MIMIR_DS_UID` to publish:

- `infrastructure/grafana/system.json`: RPS, HTTP latency, errors, DB pool use,
  and Redis operations.
- `infrastructure/grafana/ai.json`: estimated cost, token use, latency by model,
  and AI errors.
- `infrastructure/grafana/realtime.json`: active ClassScribe sessions, chunk
  rate, drop rate, and presence.

Mount `infrastructure/grafana/alerts/` into Grafana's provisioning directory.
The checked-in contact point uses email. Add a Slack receiver to
`contact-points.yml` when a workspace webhook is available.

## Where Do I Find X?

### User reported a slow lesson generation

1. Ask for the request ID from the UI or API response.
2. Search Tempo for `request.id=<requestId>`.
3. Follow the backend request through the BullMQ job and Python AI-service
   spans. The `gemini.generate_content` span shows the upstream duration and
   model without storing prompt text or user PII.

### Why is the gradebook page slow?

1. Open the System dashboard and inspect HTTP p95 latency by service.
2. Search Loki with `{service="backend"} | json | route=~".*grade.*"`.
3. Use the `traceId` on a slow log line to open the matching Tempo trace and
   inspect Prisma spans.

### Why did not my email arrive?

1. Search Loki with `{service=~"backend.*"} | json | queue="email"`.
2. Filter by the user's ID or job ID.
3. Inspect the BullMQ producer and consumer spans in Tempo. A failed job also
   increments `bullmq_dead_letter_total` and triggers the warning alert.

## Manual Verification

1. Start the stack with the observability variables set.
2. Trigger normal API calls, a lesson-plan generation, and a controlled 5xx.
3. Confirm the Sentry issue has `requestId` and `errorCode` tags.
4. Confirm Tempo contains the backend request, BullMQ job, AI-service request,
   and Gemini spans.
5. Confirm Loki logs include `traceId` and `spanId`.
6. Confirm Mimir contains the custom metrics used by the three dashboards.
