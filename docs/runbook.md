# Deployment and Operations Runbook

## Platform Layout

Fly runs stateless compute in `fra`. The backend app contains separate `api` and `worker`
process groups. Supabase hosts standard Postgres only. Upstash hosts Redis over TLS. Cloudflare
proxies the public DNS records and R2 remains the file store.

| Service              | Staging app           | Production app |
| -------------------- | --------------------- | -------------- |
| Backend API + worker | `ta-backend-staging`  | `ta-backend`   |
| Frontend             | `ta-frontend-staging` | `ta-frontend`  |
| AI service           | `ta-ai-staging`       | `ta-ai`        |

## First-Time Setup

1. Create all six Fly apps with `flyctl apps create <name>`.
2. Provision Supabase project `teacher-assistant-prod` in `aws-eu-central-1` on Pro. Confirm daily
   backups and seven-day PITR in the dashboard. Supabase is a Postgres host only: do not enable
   Auth, Realtime, Edge Functions, Storage, or Vector.
3. Set `DATABASE_URL` to the Supavisor transaction pool URL with
   `?pgbouncer=true&connection_limit=1`. Set `DIRECT_URL` to the direct port `5432` URL.
   Migrations intentionally use `DIRECT_URL`.
4. Provision Upstash Redis in `eu-central-1`, set eviction to `allkeys-lru`, and use a
   `rediss://` URL. Plain `redis://` is not accepted for deployed environments.
5. Configure Cloudflare Full (strict) TLS and proxy public records to Fly:
   `ustoz-yordamchisi.uz`, `staging.ustoz-yordamchisi.uz`, and
   `api.ustoz-yordamchisi.uz`. Add Fly certificates for each custom hostname.
6. Link the Cloudflare R2 account and create the public and private buckets.
7. Create GitHub environments `staging`, `preview`, and `production`. Add required reviewers to
   `production`; add required reviewers to `preview` because preview apps execute reviewed PR code.
8. Set GitHub secrets: `FLY_API_TOKEN`, `CODECOV_TOKEN`, `SENTRY_AUTH_TOKEN`, `SMOKE_EMAIL`,
   `SMOKE_PASSWORD`, and preview-only `FLY_PREVIEW_ENV`. `GHCR_TOKEN` is only needed if the image
   pipeline is later moved from Fly's registry to GHCR.
9. Set GitHub variables for custom URLs and app names when defaults are not sufficient. The deploy
   workflows document every `STAGING_*` and `PRODUCTION_*` variable they read.

## Sync Secrets

Create gitignored `.env.staging` and `.env.production` files from `.env.example`, then stage each
service's allowlisted values. See `docs/deployment-env.md` for where each value comes from and the
PowerShell commands for Windows.

```bash
scripts/sync-secrets.sh .env.staging backend ta-backend-staging
scripts/sync-secrets.sh .env.staging frontend ta-frontend-staging
scripts/sync-secrets.sh .env.staging ai ta-ai-staging
```

Repeat with `.env.production` and the production app names. The script uses `flyctl secrets import
--stage`, so values take effect on the next deploy. Keep frontend values least-privileged: database,
Redis, provider, and storage credentials belong only to the backend or AI app.

## How to Deploy

Every pull request runs CI. A merge to `main` deploys staging. A `v*` tag starts production jobs,
which wait at the GitHub `production` environment approval gate.

```bash
git tag v1.0.0
git push origin v1.0.0
```

Backend deploys run `node dist/release.js` once before rollout. The release command swaps
`DATABASE_URL` to `DIRECT_URL`, runs `prisma migrate deploy`, and checks Redis. Fly blue-green
rollout then waits for service-level readiness checks before routing traffic.

## Legacy Beta Cutover

The one-time legacy-to-v2 migration is not a normal Fly release. Use:

- `docs/cutover.md` for the scheduled minute-by-minute window.
- `docs/rollback.md` for the standalone 15-minute return-to-legacy procedure.
- `docs/launch-comms.md` for approved customer and incident-channel messages.
- `docs/post-launch-monitoring.md` for the 72-hour watch and seven-day legacy retirement.

Cloudflare proxied records use an automatic 300-second TTL. Keep proxying on during the cutover;
the release-aware public smoke probe is the source of truth for convergence.

## How to Roll Back a Stateless Release

List prior releases, select the previous image digest, and redeploy it:

```bash
flyctl releases --app ta-backend
flyctl deploy . --config backend/fly.toml --app ta-backend \
  --image registry.fly.io/ta-backend@sha256:<previous-digest>
```

Repeat for frontend or AI as needed. Do not reverse an applied database migration during incident
response unless the migration has a tested down plan. Prefer a forward fix.

## How to Scale a Service

Scale API and worker process groups independently:

```bash
flyctl scale count api=2 worker=2 --app ta-backend
flyctl scale count 2 --app ta-frontend
flyctl scale count 2 --app ta-ai
```

`DATABASE_URL` uses `connection_limit=1`. Recalculate pooled connection demand before raising
backend machine counts substantially.

## How to Read Sentry Breadcrumbs

1. Open the issue and record release, environment, `requestId`, route, and user id when present.
2. Follow `requestId` into Loki, then use `traceId` to inspect Tempo.
3. For queued work, follow the BullMQ producer and consumer spans to the AI or notification call.
4. Compare the first bad release with the previous healthy Fly release before rolling back.

See `docs/observability.md` for dashboard and query details.

## How to Drain a BullMQ Queue

Queue draining is destructive: it pauses the queue and discards waiting and delayed jobs. Use an
ADMIN or SUPERADMIN token with `ops:queue_admin`, record the incident reason, and call:

```bash
curl --fail --request POST \
  --header "Authorization: Bearer $ADMIN_TOKEN" \
  "https://api.ustoz-yordamchisi.uz/api/v1/admin/ops/queues/<queue-name>/drain"
```

Inspect queue counts before and after in `/admin/ops/queues`. The action is written to the audit log.

## Monthly Restore Drill

1. Restore the newest production Supabase snapshot into `teacher-assistant-staging`.
2. Point staging `DATABASE_URL` and `DIRECT_URL` at the restored project.
3. Deploy staging so the release command verifies migrations and Redis.
4. Run the scheduled smoke workflow manually and the golden-path E2E suite.
5. Record restore start time, completion time, failures, and follow-up owner in the incident log.
6. Restore the normal staging database URLs and redeploy staging.

## Preview Environments

Apply the `preview` label only after reviewing same-repository PR code. The workflow creates
`ta-frontend-pr-<number>`, `ta-backend-pr-<number>`, and `ta-ai-pr-<number>`, uses staging data,
comments URLs on the PR, and destroys the apps on close. Fork previews are intentionally blocked.
