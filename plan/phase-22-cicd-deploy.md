# Phase 22 — CI/CD + Fly.io Deployment

> Token cost: **medium-large** (~50–80k).

## Prerequisites
- Phases completed: 0–21.

## Context for fresh session

Architecture reference: §13. Earlier phases left Dockerfiles and `fly.toml` stubs; this phase wires the full deploy pipeline, sets up Fly apps, configures secrets, and runs the first staging deploy.

## Goal
- GitHub Actions runs lint, typecheck, test, build, codegen-drift, dependency audit on every PR.
- Merge to `main` deploys to staging with blue-green strategy and runs migrations.
- A tagged release (`v1.0.0`) deploys to production with manual approval.
- Per-PR preview environments stand up frontend + backend + ai with shared staging DB.
- Health checks gate the rollout; failed health check rolls back.

## Deliverables (checklist)

### Dockerfiles
- [ ] [`backend/Dockerfile`](../backend/Dockerfile) — multi-stage:
  - `deps`: install pnpm dependencies (workspace-aware).
  - `build`: copy source, run `pnpm --filter backend build` + `pnpm --filter backend prisma generate`.
  - `runtime`: `node:22-slim` or `gcr.io/distroless/nodejs22-debian12`. Copy `dist/`, `node_modules`, `package.json`, `prisma/`. Non-root user. Healthcheck `curl /api/v1/health/live`.
  - Two entrypoints via `CMD` switch:
    - `CMD ["node", "dist/main.js"]` — API.
    - `CMD ["node", "dist/main.worker.js"]` — worker; selected by Fly's `processes` config.
- [ ] [`frontend/Dockerfile`](../frontend/Dockerfile) — multi-stage:
  - `deps`, `build` (`pnpm --filter frontend build` with `output: 'standalone'`), `runtime` copying `.next/standalone`, `.next/static`, `public/`.
  - `CMD ["node", "server.js"]`.
- [ ] [`ai-service/Dockerfile`](../ai-service/Dockerfile) — `python:3.12-slim`, non-root, copy `app/`, `pyproject.toml`. Healthcheck `curl /v1/health/live`.

### Fly configs
- [ ] [`backend/fly.toml`](../backend/fly.toml):
  ```toml
  app = "ta-backend"
  primary_region = "fra"
  [build]
    dockerfile = "Dockerfile"
  [processes]
    api = "node dist/main.js"
    worker = "node dist/main.worker.js"
  [[services]]
    internal_port = 3001
    processes = ["api"]
    [[services.ports]]
      handlers = ["http"]
      port = 80
    [[services.ports]]
      handlers = ["tls", "http"]
      port = 443
    [services.concurrency]
      type = "requests"
      hard_limit = 200
      soft_limit = 150
  [deploy]
    release_command = "node dist/release.js"   # runs prisma migrate deploy
    strategy = "bluegreen"
  ```
- [ ] [`frontend/fly.toml`](../frontend/fly.toml), [`ai-service/fly.toml`](../ai-service/fly.toml) — analogous, single-process.
- [ ] Release command in backend: a small Node script (`backend/src/release.ts`) that runs `pnpm prisma migrate deploy` + warms Redis connection + does nothing else.

### GitHub Actions workflows
- [ ] [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) — runs on every push:
  - Matrix: lint, typecheck, test (backend), test (frontend), test (ai-service via pytest).
  - Cache: pnpm store, Turbo cache (remote, via GitHub Actions cache backend).
  - Dependency audit step (Phase 21).
  - OpenAPI codegen drift check (Phase 13).
  - Coverage diff comment.
- [ ] [`.github/workflows/deploy-backend.yml`](../.github/workflows/deploy-backend.yml), `deploy-frontend.yml`, `deploy-ai.yml`:
  - Triggered on push to `main` (staging) and on git tags `v*` (production with `environment: production` for approval gating).
  - Steps: build Docker image with `--build-arg GIT_SHA=…`, `flyctl deploy --remote-only --image …`, smoke test against `/health/ready`.
- [ ] [`.github/workflows/preview.yml`](../.github/workflows/preview.yml) — on PR opened/synced if labeled `preview`:
  - `flyctl deploy --app ta-frontend-pr-${{number}} …` for each component.
  - Comment on PR with the preview URLs.
  - Auto-destroy on PR close.

### Secrets in CI / Fly
- [ ] GitHub repository secrets: `FLY_API_TOKEN`, `GHCR_TOKEN` (if using GHCR for images), `CODECOV_TOKEN`, `SENTRY_AUTH_TOKEN`.
- [ ] Fly secrets: every env var from `.env.example` configured per Fly app via `flyctl secrets set`. A script `scripts/sync-secrets.sh` (idempotent) reads a `.env.staging` (gitignored) and uploads.

### Database (Supabase managed Postgres)
- [ ] Provision Supabase project `teacher-assistant-prod` in `aws-eu-central-1` (Frankfurt — co-located with Fly compute, ~5 ms intra-region).
- [ ] Plan: **Pro** ($25/mo). Free tier pauses inactive projects after 7 days and has no PITR — unacceptable for production. Pro gives daily backups + 7-day point-in-time recovery + always-on compute.
- [ ] Two URLs configured as Fly secrets on `ta-backend` and `ta-worker`:
  - `DATABASE_URL` = Supavisor pooler URL: `postgresql://postgres.<project-ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1`
  - `DIRECT_URL` = direct connection URL: `postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres`
- [ ] **Connection limits**: with `connection_limit=1` per machine via the pooler, 8 backend machines × 1 = 8 client connections to Supavisor; Supavisor multiplexes onto Postgres. Pro tier supports up to 200 direct + ~200 pooled = plenty of headroom.
- [ ] **Release command must use `DIRECT_URL`**: `backend/src/release.ts` overrides `process.env.DATABASE_URL = process.env.DIRECT_URL` before invoking `prisma migrate deploy`. Prepared statements + advisory locks that `prisma migrate` uses are incompatible with Supavisor's transaction-mode pooling.
- [ ] **Backups & DR**:
  - Verify Pro tier daily snapshot + 7-day PITR is enabled in the Supabase dashboard.
  - Monthly drill: restore a snapshot to a `teacher-assistant-staging` project and run the e2e smoke suite against it. Add to `docs/runbook.md`.
- [ ] **Network**: TLS-only by default. Defer IP allowlisting until Fly's egress IP ranges are stable; for v1, rely on TLS + DB password rotation.
- [ ] **What we do NOT use from Supabase**: Auth, Realtime, Edge Functions, Storage, Vector. Supabase is purely a Postgres host — keeps zero vendor lock-in. If we ever migrate off, we `pg_dump` and restore anywhere.

### Redis (Upstash Serverless)
- [ ] Provision Upstash Redis database in `eu-central-1`, TLS enabled, eviction policy `allkeys-lru` (Socket.io session keys can be evicted; refresh-token keys have short TTLs).
- [ ] Plan: **Pay-as-you-go**. Free tier covers initial launch (10k cmd/day); production peak (~500 req/s) costs ~$10–20/mo.
- [ ] `REDIS_URL` Fly secret: `rediss://default:<password>@<region>.upstash.io:6379`.
- [ ] **TLS is mandatory** — use `rediss://` (not `redis://`). BullMQ, Socket.io adapter, and the auth/session code all support `rediss://` natively.

### Edge & DNS
- [ ] Cloudflare proxies `*.ustoz-yordamchisi.uz` → Fly.io.
- [ ] R2 + Cloudflare account linked.
- [ ] SSL via Cloudflare (full strict) + Fly TLS.

### Smoke tests
- [ ] [`.github/workflows/smoke.yml`](../.github/workflows/smoke.yml) — runs every 15 min:
  - GET `/api/v1/health/ready` (≤ 1s).
  - POST `/auth/login` with a smoke-test account (returns 200 + valid JWT).
  - Open `/dashboard` via Playwright headless, assert login flow.
- [ ] Alerts on failures via Grafana (Phase 20).

### Documentation
- [ ] [`docs/runbook.md`](../docs/runbook.md):
  - "How to deploy", "How to roll back", "How to scale a service", "How to read Sentry breadcrumbs", "How to drain a BullMQ queue".
- [ ] [`docs/oncall.md`](../docs/oncall.md) — incident response: who/what/when.

## Implementation guidance

- **Image size**: aim under 300 MB for backend. Distroless base + `pnpm prune --production` does most of it. Don't bother with multi-stage tricks beyond the obvious.
- **Turbo remote cache** via GitHub Actions cache is essential; cuts CI from ~12 min to ~4 min.
- **Don't use `flyctl deploy --auto-confirm` in production** without a manual approval gate.
- **Blue-green** on Fly: `strategy = "bluegreen"`. Requires v2 machines. Verify via a manual test before relying.
- **DB migrations in release command** can deadlock if a long-running deploy holds locks. Use `prisma migrate deploy` (idempotent, fast), not `prisma migrate dev`. The release script swaps `DATABASE_URL` to `DIRECT_URL` before invoking migrations — Supavisor's transaction-mode pooler breaks prepared statements and advisory locks.
- **Preview environments** share staging DB. This is a known limitation — tests don't isolate. Acceptable for v1; isolate when the PR rate justifies separate DBs.

## Success criteria (verification commands)

```bash
# Local image build
docker build -t ta-backend:test -f backend/Dockerfile .
docker run --rm -p 3001:3001 -e DATABASE_URL=$DATABASE_URL ta-backend:test &

# CI on a feature branch
gh workflow run ci.yml
# All green.

# Staging deploy
git push origin main
# Watch flyctl logs for ta-backend, ta-frontend, ta-ai.

# Smoke
curl -s https://staging.ustoz-yordamchisi.uz/api/v1/health/ready
# 200.

# Rollback drill
flyctl releases --app ta-backend
flyctl deploy --image registry.fly.io/ta-backend@sha256:<previous>
```

## Anti-goals
- Do not migrate to Kubernetes. Fly is fine for v1.
- Do not implement canary deploys. Blue-green is enough.
- Do not adopt Supabase Auth / Realtime / Edge Functions / Storage. Supabase is a managed Postgres host *only*. We own auth (Passport JWT), realtime (Socket.io), and file storage (R2) deliberately, and want zero lock-in beyond standard Postgres.
- Do not run Postgres on Fly. Their managed Postgres has known durability issues — Fly is for stateless compute only.
- Do not run Redis on Fly. Upstash's serverless model is cheaper and zero-ops at our scale.

## Handoff to next phase
Pipeline ships staging on push. Phase 23 migrates data from the legacy system into the new schema.
