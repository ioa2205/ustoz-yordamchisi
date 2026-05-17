# Phase 11b — Admin Backend

> Token cost: **large** (~150–220k). Production-grade admin API; security-critical surface. Do not rush.

## Prerequisites
- Phases completed: 0–11.
- Required env vars: `IMPERSONATION_TTL_SECONDS` (default 3600), `ADMIN_AUDIT_ARCHIVE_BUCKET` (R2 bucket name), `DAILY_METRIC_CRON` (default `30 0 * * *`), `GDPR_DELETE_GRACE_DAYS` (default 30), all secrets from Phase 0/3.
- Required services: Postgres + Redis + R2 + BullMQ workers from Phase 6 + AI service from Phase 5 (for cost endpoints).

## Context for fresh session

> Paste this whole block into a new Claude Code session.

You are in the Teacher Assistant rebuild monorepo. The application backend (NestJS 10 + Prisma + Postgres + Redis + BullMQ) is fully operational after Phases 0–11: auth with refresh-rotation + reuse detection + impersonation token plumbing, granular `PermissionGuard` with `@RequirePermission('...')`, all domain modules (users, classrooms, gradebook, content, library, calendar, community, classscribe, files, notifications), BullMQ queues, the Python AI service. The frontend does not exist yet — that comes in Phases 12–17.

This phase builds the **admin backend** — the API surface used by the admin frontend in Phase 17b. Architecture reference: [`plan/01-architecture.md`](./01-architecture.md), especially §14 (admin panel architecture — read end to end), §8 (RBAC and impersonation tokens), §2 (admin tables already in the schema). Legacy admin pain points: [`plan/00-analysis.md`](./00-analysis.md) — search for "admin", note specifically the in-memory CSV export anti-pattern, JSON-blob settings, no audit trail.

The phase has nine sub-modules under `backend/src/modules/admin/`. Each is a self-contained NestJS module mounted under `/api/v1/admin/*`. Every write endpoint is audit-logged via an `AuditInterceptor` that reads `@AuditAction(...)` metadata; routes without explicit `@NoAudit('reason')` and without `@AuditAction(...)` cause a startup-time fatal (defense in depth).

## Goal
Deliver a complete admin REST API that the admin frontend in Phase 17b can consume to operate the platform: dashboards backed by pre-computed daily rollups, full user-lifecycle management with safe destructive operations, impersonation with hard caps and audit trail, immutable audit log with search and export, typed feature flags with cohort rollouts, content moderation, AI cost insights and job retries, ops tooling (queue health, slow queries, cache management), GDPR export/delete workflows, internal user notes, saved segment views, and streamed CSV exports that don't blow up at 100k rows.

## Deliverables (checklist)

### Module skeleton
- [ ] [`backend/src/modules/admin/admin.module.ts`](../backend/src/modules/admin/admin.module.ts) — imports all sub-modules below. Registers `AuditInterceptor` and `DenyDuringImpersonationGuard` at module scope. Applies `PermissionGuard` globally on this module via `APP_GUARD` provider override is not needed (already global from Phase 3); just rely on `@RequirePermission(...)`.
- [ ] [`backend/src/modules/admin/admin.controller.ts`](../backend/src/modules/admin/admin.controller.ts) — only `GET /admin/whoami` (returns the admin's effective permissions, role, active impersonation if any). Everything else lives in sub-modules.
- [ ] [`backend/src/modules/admin/services/audit.service.ts`](../backend/src/modules/admin/services/audit.service.ts) — `log({adminId, action, targetType?, targetId?, before?, after?, reason?, impersonating?, requestId, ipAddress, userAgent})`. Sanitizes `before`/`after` JSON (redacts known PII paths: `password*`, `*Token*`, `email`, `phoneE164`, raw R2 keys). Single insert into `AdminAuditLog`. No update/delete paths exposed.
- [ ] [`backend/src/common/interceptors/audit.interceptor.ts`](../backend/src/common/interceptors/audit.interceptor.ts) — reads `@AuditAction(action)` metadata; on successful response, calls `auditService.log(...)`. On error, logs a `*.failed` variant. Sanitizes before/after based on a `@AuditCapture('before' | 'after' | 'both' | 'none')` companion decorator.
- [ ] [`backend/src/common/decorators/audit-action.decorator.ts`](../backend/src/common/decorators/audit-action.decorator.ts), `audit-capture.decorator.ts`, `no-audit.decorator.ts` — implementations.
- [ ] Startup check in `admin.module.ts.onModuleInit()`: walk every controller method registered under `admin/*`; fatal-throw if any lacks `@AuditAction(...)` or `@NoAudit('reason')`. CI test in Phase 19 also asserts this.

### Sub-module: dashboard
- [ ] [`backend/src/modules/admin/dashboard/dashboard.controller.ts`](../backend/src/modules/admin/dashboard/dashboard.controller.ts):
  - `GET /admin/dashboard/overview` — current snapshot: users (total, last24h, last7d), DAU/WAU/MAU from `DailyMetric`, active classrooms, AI spend MTD, top features by usage, error rate (last 1h), p95 latency (last 1h). `@RequirePermission('users:read')`.
  - `GET /admin/dashboard/trends?metric=dau&range=30d` — time-series from `DailyMetric`. Supported metrics: `dau`, `wau`, `mau`, `signups`, `aiCostUsd`, `aiCalls`, `errors`, `p95Ms`, `activeClassrooms`. `@RequirePermission('users:read')`.
  - `GET /admin/dashboard/system-health` — live: BullMQ queue depths, dead-letter counts (Phase 6 exposes a service), Redis used memory %, Postgres connection count, AI service health (`GET /v1/health`), Sentry recent issue count (read via SDK). 5s cached. `@RequirePermission('ops:queue_admin')`.
  - `GET /admin/dashboard/anomalies` — recent anomaly detections from a scheduled job (next bullet). `@RequirePermission('users:read')`.
- [ ] [`backend/src/modules/admin/dashboard/dashboard.service.ts`](../backend/src/modules/admin/dashboard/dashboard.service.ts) — reads `DailyMetric` for trends, runs cheap live aggregates only when necessary.
- [ ] BullMQ producer `compute-daily-metrics` job (cron `30 0 * * *`):
  - Computes `{dau, wau, mau, signups24h, signups7d, signups30d, activeClassrooms, aiCostUsd, aiCalls, aiTokensIn, aiTokensOut, errors, p95Ms, deadLetterTotal, queueDepthMax}` for the previous day.
  - Upserts a single `DailyMetric` row keyed by date. Idempotent (re-run produces same result).
  - Backfill script `backend/scripts/backfill-daily-metrics.ts` for first run.
- [ ] BullMQ producer `detect-anomalies` (cron every hour):
  - Cheap checks: user with >$10 AI cost in last hour, sudden 10x spike in any feature's usage vs 24h moving average, 5xx rate >1%, dead-letter growth >5/hr.
  - Writes anomaly rows to a new `AdminAnomaly` Redis stream (TTL 7d). Surface in `/admin/dashboard/anomalies`.
  - Phase 20 (observability) emits matching Grafana alerts; this is the in-app surface.

### Sub-module: users
- [ ] [`backend/src/modules/admin/users/users.controller.ts`](../backend/src/modules/admin/users/users.controller.ts):
  - `GET /admin/users` — cursor-paginated list with filters: `q` (full-text on email + fullName using Postgres `pg_trgm`), `role`, `status`, `signupAfter`, `signupBefore`, `lastActiveAfter`, `lastActiveBefore`, `hasIntegration` (provider enum). Returns sanitized user list. `@RequirePermission('users:read')`.
  - `GET /admin/users/:id` — full profile + counts (classrooms, students, lesson plans, ai usage last 30d, AI cost last 30d, last 5 sessions). `@RequirePermission('users:read')`.
  - `GET /admin/users/:id/timeline?cursor=...&limit=50` — merged timeline of: sessions, AI calls (from `AiUsageEvent`), content created (lesson plans, resources), grades entered, audit events about this user. Each entry has `{kind, at, summary, refUrl}`. Cursor on `(at, id)`. `@RequirePermission('users:read')`.
  - `GET /admin/users/:id/sessions` — active sessions from Redis + DB `Session` rows. `@RequirePermission('users:read')`.
  - `PATCH /admin/users/:id` — partial update: `fullName`, `role` (gated by `users:role_change`), `status` (`users:suspend` for SUSPEND/ACTIVE, `users:delete` for DEACTIVATED). Validates state transitions. `@AuditAction('user.update')`.
  - `POST /admin/users/:id/suspend` — sets status to SUSPENDED, force-logout all sessions, revoke refresh-token family. Body `{reason}` required. `@RequirePermission('users:suspend')` `@AuditAction('user.suspend')`.
  - `POST /admin/users/:id/unsuspend` — reverses. `@RequirePermission('users:suspend')` `@AuditAction('user.unsuspend')`.
  - `POST /admin/users/:id/force-logout` — revokes every session for this user. `@RequirePermission('users:force_logout')` `@AuditAction('user.force_logout')`.
  - `POST /admin/users/:id/reset-password` — issues a password-reset token, emails the user. Does NOT change the password directly. `@RequirePermission('users:reset_password')` `@AuditAction('user.reset_password')`.
  - `POST /admin/users/:id/resend-verification` — sends email/phone verification again. `@RequirePermission('users:reset_password')` `@AuditAction('user.resend_verification')`.
  - `DELETE /admin/users/:id` — schedules deletion (creates `DataSubjectRequest(kind=DELETE)` with `scheduledFor = now + GDPR_DELETE_GRACE_DAYS`). Does NOT hard-delete here. `@RequirePermission('users:delete')` `@AuditAction('user.delete.schedule')`.
  - `POST /admin/users/:id/restore` — cancels a pending deletion. `@RequirePermission('users:delete')` `@AuditAction('user.delete.cancel')`.
- [ ] [`backend/src/modules/admin/users/users.service.ts`](../backend/src/modules/admin/users/users.service.ts) — orchestrates above. Calls into existing `users` module's service for DB writes; admin module never writes Prisma tables directly.
- [ ] [`backend/src/modules/admin/users/bulk.controller.ts`](../backend/src/modules/admin/users/bulk.controller.ts):
  - `POST /admin/users/bulk` — body `{ids: string[], action: 'suspend' | 'unsuspend' | 'force_logout', reason}`. If `ids.length > 50`, enqueues a BullMQ `admin-bulk-user-action` job and returns `{jobId}` for progress polling. Otherwise runs inline. `@RequirePermission` matches the action. `@AuditAction('user.bulk.${action}')` writes one audit row per affected user.

### Sub-module: impersonation
- [ ] [`backend/src/modules/admin/impersonation/impersonation.controller.ts`](../backend/src/modules/admin/impersonation/impersonation.controller.ts):
  - `POST /admin/impersonation/start` — body `{targetUserId, reason}` (reason ≥10 chars). Validates target is not SUPERADMIN, admin is not already impersonating. Creates `ImpersonationSession`, mints token via `auth.service.issueImpersonationToken`, sets cookies/body (matches mobile shape: returns body too for SDK clients). `@RequirePermission('users:impersonate')` `@AuditAction('user.impersonate.start')`.
  - `POST /admin/impersonation/end` — body none (uses current impersonation context). Marks `ImpersonationSession.endedAt = now`, revokes the impersonation token. `@AuditAction('user.impersonate.end')`.
  - `GET /admin/impersonation/active` — lists active impersonation sessions for monitoring. `@RequirePermission('audit:read')`.
- [ ] [`backend/src/modules/admin/impersonation/impersonation.service.ts`](../backend/src/modules/admin/impersonation/impersonation.service.ts) — state transitions; emits Redis pub-sub `impersonation.started` / `impersonation.ended` so the admin frontend (Phase 17b) can react in real time.
- [ ] BullMQ scheduled job `expire-impersonations` (every minute): scans `ImpersonationSession` where `endedAt IS NULL AND expiresAt < now`, marks them ended. Defense in depth; the token rejection happens at `JwtStrategy` already.

### Sub-module: audit
- [ ] [`backend/src/modules/admin/audit/audit.controller.ts`](../backend/src/modules/admin/audit/audit.controller.ts):
  - `GET /admin/audit` — cursor-paginated search. Filters: `adminId`, `action` (exact or prefix like `user.*`), `targetType`, `targetId`, `impersonating`, `from`, `to`, `q` (full-text on `before`+`after`+`reason`). `@RequirePermission('audit:read')`.
  - `GET /admin/audit/:id` — single entry with full before/after diff (already sanitized at write time). `@RequirePermission('audit:read')`.
  - `GET /admin/audit/actions` — distinct action keys with counts (for filter UI). `@RequirePermission('audit:read')`.
- [ ] [`backend/src/modules/admin/audit/audit-export.controller.ts`](../backend/src/modules/admin/audit/audit-export.controller.ts):
  - `POST /admin/audit/exports` — body `{filter}` matches search filters. Enqueues a BullMQ `audit-export` job that streams matching rows to a CSV in R2 (multipart upload), returns signed URL valid 24h. Returns `{jobId}`. `@RequirePermission('audit:export')` `@AuditAction('audit.export')`.
  - `GET /admin/audit/exports/:jobId` — status + signed URL when ready.
- [ ] BullMQ producer `archive-audit-monthly` (cron `0 4 1 * *`): exports rows older than 2 years to R2 audit-archive bucket as Parquet, then temporarily drops the immutable triggers, deletes archived rows, recreates triggers. Document the trigger lifecycle in the runbook.

### Sub-module: permissions & grants
- [ ] [`backend/src/modules/admin/permissions/permissions.controller.ts`](../backend/src/modules/admin/permissions/permissions.controller.ts):
  - `GET /admin/permissions` — list all permission keys grouped by category. `@RequirePermission('audit:read')`.
  - `GET /admin/permissions/roles` — current role → permission mapping. `@RequirePermission('audit:read')`.
  - `PATCH /admin/permissions/roles/:role` — replaces the permission set for a role. `@RequirePermission('grants:create')` (treated as critical). `@AuditAction('permissions.role.update')`.
  - `POST /admin/permissions/grants` — body `{granteeId, permissionKey, expiresAt, reason}`. Creates `AdminGrant`. Validates `expiresAt - now ≤ 24h`. `@RequirePermission('grants:create')` `@AuditAction('grants.create')`. Emits pub-sub `permission.invalidate` so PermissionGuard caches refresh.
  - `DELETE /admin/permissions/grants/:id` — revokes an active grant. `@RequirePermission('grants:create')` `@AuditAction('grants.revoke')`.
  - `GET /admin/permissions/grants/active` — list active (non-expired, non-revoked) grants. `@RequirePermission('audit:read')`.

### Sub-module: feature flags
- [ ] [`backend/src/modules/admin/flags/flags.controller.ts`](../backend/src/modules/admin/flags/flags.controller.ts):
  - `GET /admin/flags` — list all flags with current state. `@RequirePermission('flags:read')`.
  - `GET /admin/flags/:key` — single flag detail + evaluation count last 24h (read from `FeatureFlagEvalEvent` if we add it later; for v1 just return the row). `@RequirePermission('flags:read')`.
  - `PATCH /admin/flags/:key` — body `{enabled?, rolloutPercent?, rolloutCohort?, description?}`. Validates the cohort JSON against the typed schema for that flag (per architecture §14.5). `@RequirePermission('flags:write')` `@AuditAction('flags.update')`.
  - `POST /admin/flags/:key/killswitch` — body `{enabled: boolean}`. Toggles the kill switch. `@RequirePermission('flags:killswitch')` `@AuditAction('flags.killswitch')`. Emits Redis pub-sub to invalidate the in-process cache.
- [ ] [`backend/src/common/feature-flag.service.ts`](../backend/src/common/feature-flag.service.ts) — `isEnabled(key, user): boolean`. Reads from in-memory cache (60s TTL), checks killSwitch first, then cohort filter, then `rolloutPercent` via deterministic hash of `userId + key`. Subscribed to the pub-sub channel for cache invalidation.

### Sub-module: content moderation
- [ ] [`backend/src/modules/admin/content/content.controller.ts`](../backend/src/modules/admin/content/content.controller.ts):
  - `GET /admin/content/reports` — community-posts moderation queue (reads from `PostReport` if Phase 7 ships it; otherwise stub with empty list and TODO). `@RequirePermission('content:moderate')`.
  - `POST /admin/content/posts/:id/hide` — hides a community post. `@AuditAction('content.post.hide')`.
  - `POST /admin/content/posts/:id/unhide` — reverses. `@AuditAction('content.post.unhide')`.
  - `POST /admin/content/posts/:id/delete` — soft-delete a post. `@AuditAction('content.post.delete')`.
  - `GET /admin/content/ai-flags` — AI-generated content flagged as potentially problematic (via Phase 5 content-filter signal). `@RequirePermission('content:moderate')`.

### Sub-module: AI operations
- [ ] [`backend/src/modules/admin/ai/ai-ops.controller.ts`](../backend/src/modules/admin/ai/ai-ops.controller.ts):
  - `GET /admin/ai/costs?range=30d&groupBy=feature|model|user` — aggregated AI cost from `AiUsageEvent`. Pre-computed daily roll-up table `AiUsageDaily(day, feature, model, userId, inputTokens, outputTokens, costUsd)` produced by a BullMQ job; the endpoint reads only this. `@RequirePermission('ai:view_costs')`.
  - `GET /admin/ai/usage/users/top?range=7d&limit=50` — top users by AI cost. `@RequirePermission('ai:view_costs')`.
  - `GET /admin/ai/prompt-versions` — current active prompt version per feature (reads `ai-service` config endpoint via internal gateway). `@RequirePermission('ai:view_costs')`.
  - `POST /admin/ai/jobs/:jobId/retry` — manually re-enqueues a failed BullMQ AI job. `@RequirePermission('ai:retry_jobs')` `@AuditAction('ai.job.retry')`.
  - `POST /admin/ai/budget/override` — body `{date, newBudgetUsd, reason}`. Bumps the daily budget for one day. `@RequirePermission('ai:override_budget')` `@AuditAction('ai.budget.override')`.
- [ ] BullMQ producer `compute-ai-usage-daily` (cron `15 0 * * *`): rolls `AiUsageEvent` rows from previous day into `AiUsageDaily`. Phase 1's schema adds this table — note it as a Phase 1 amendment in the README.

### Sub-module: ops
- [ ] [`backend/src/modules/admin/ops/queues.controller.ts`](../backend/src/modules/admin/ops/queues.controller.ts):
  - `GET /admin/ops/queues` — per-queue: depth, active count, completed/24h, failed/24h, dead-letter count. Reads from BullMQ `QueueEvents`. `@RequirePermission('ops:queue_admin')`.
  - `GET /admin/ops/queues/:name/jobs?state=failed|active|delayed` — paginated job list. `@RequirePermission('ops:queue_admin')`.
  - `POST /admin/ops/queues/:name/jobs/:jobId/retry` — `@AuditAction('ops.job.retry')`.
  - `POST /admin/ops/queues/:name/drain` — pauses + drains a queue. Dangerous: only `ADMIN`/`SUPERADMIN`. `@RequirePermission('ops:queue_admin')` `@AuditAction('ops.queue.drain')`.
- [ ] [`backend/src/modules/admin/ops/db.controller.ts`](../backend/src/modules/admin/ops/db.controller.ts):
  - `GET /admin/ops/db/slow-queries?limit=20` — top by mean exec time from `pg_stat_statements`. `@RequirePermission('ops:db_inspect')`. Requires the extension; Phase 22 enables it in Supabase.
  - `GET /admin/ops/db/connections` — current `pg_stat_activity` summary. `@RequirePermission('ops:db_inspect')`.
- [ ] [`backend/src/modules/admin/ops/cache.controller.ts`](../backend/src/modules/admin/ops/cache.controller.ts):
  - `GET /admin/ops/cache/stats` — Redis `INFO` summary. `@RequirePermission('ops:cache_admin')`.
  - `DELETE /admin/ops/cache/keys` — body `{pattern}`. Refuses raw `*`. `@RequirePermission('ops:cache_admin')` `@AuditAction('ops.cache.delete')`.

### Sub-module: support
- [ ] [`backend/src/modules/admin/support/notes.controller.ts`](../backend/src/modules/admin/support/notes.controller.ts):
  - `GET /admin/users/:id/notes` — list notes (pinned first). `@RequirePermission('users:read')`.
  - `POST /admin/users/:id/notes` — body `{body, isPinned}`. `@RequirePermission('support:notes_write')` `@AuditAction('support.note.create')` `@AuditCapture('after')`.
  - `PATCH /admin/users/:id/notes/:noteId` — `@RequirePermission('support:notes_write')` `@AuditAction('support.note.update')` `@AuditCapture('both')`.
  - `DELETE /admin/users/:id/notes/:noteId` — `@RequirePermission('support:notes_write')` `@AuditAction('support.note.delete')`.
- [ ] [`backend/src/modules/admin/support/saved-views.controller.ts`](../backend/src/modules/admin/support/saved-views.controller.ts):
  - `GET /admin/saved-views?kind=users` — list current admin's saved views + shared views.
  - `POST /admin/saved-views` — create.
  - `PATCH /admin/saved-views/:id`, `DELETE /admin/saved-views/:id` — owner or SUPERADMIN.
  - `@RequirePermission('users:read')` (low risk).

### Sub-module: GDPR
- [ ] [`backend/src/modules/admin/gdpr/gdpr.controller.ts`](../backend/src/modules/admin/gdpr/gdpr.controller.ts):
  - `POST /admin/gdpr/users/:id/export` — creates `DataSubjectRequest(kind=EXPORT)`, enqueues `gdpr-export` job. `@RequirePermission('gdpr:export')` `@AuditAction('gdpr.export.start')`.
  - `POST /admin/gdpr/users/:id/delete` — creates `DataSubjectRequest(kind=DELETE, scheduledFor=now+GDPR_DELETE_GRACE_DAYS)`, suspends user immediately. `@RequirePermission('gdpr:delete')` `@AuditAction('gdpr.delete.schedule')`.
  - `POST /admin/gdpr/requests/:id/cancel` — cancels pending request. `@AuditAction('gdpr.cancel')`.
  - `GET /admin/gdpr/requests?status=pending` — listing. `@RequirePermission('gdpr:export')`.
- [ ] BullMQ processor `gdpr-export`: collects all user-owned data (profile, classrooms, students, grades, lesson plans, ai usage, audit log mentions, calendar events, community posts), assembles a ZIP of JSON + CSV files, uploads to R2 private bucket, marks request `COMPLETED`, emails the user via Resend with a 7-day signed URL.
- [ ] BullMQ processor `gdpr-delete`: scheduled processor that fires daily; finds `DataSubjectRequest` rows where `scheduledFor <= now AND status = PENDING`, hard-deletes user data, nulls PII in `AdminAuditLog` rows mentioning them (keeps the audit row, removes the PII), marks request `COMPLETED`, sends confirmation email.

### Sub-module: exports (streamed)
- [ ] [`backend/src/modules/admin/exports/exports.controller.ts`](../backend/src/modules/admin/exports/exports.controller.ts):
  - `POST /admin/exports/users` — body `{filter}` matches user search filter. Enqueues a streaming CSV job; returns `{jobId}`. `@RequirePermission('users:export_data')` `@AuditAction('admin.export.users')`.
  - `POST /admin/exports/audit` — see audit sub-module.
  - `POST /admin/exports/ai-usage` — same pattern, by feature/user/range. `@RequirePermission('ai:view_costs')` `@AuditAction('admin.export.ai_usage')`.
  - `GET /admin/exports/:jobId` — status + signed URL when ready (R2 private bucket, valid 24h).
- [ ] BullMQ processor `streaming-csv-export`: uses Postgres cursor (`prisma.$queryRaw` returning `AsyncIterable`) → Node `Readable` → `csv-stringify` Transform → R2 multipart upload. Never buffers more than 1MB. Includes progress events on a Redis stream that the frontend reads via Socket.io.

### Real-time admin namespace
- [ ] [`backend/src/modules/admin/realtime/admin.gateway.ts`](../backend/src/modules/admin/realtime/admin.gateway.ts) — Socket.io `/admin` namespace.
  - Handshake requires `audit:read` permission minimum.
  - Rooms: `dashboard` (admin opt-in for live system-health + anomalies), `impersonations` (live active-impersonation stream), `exports:<jobId>` (progress on a streaming export).
  - Emits: `queue.depth.changed`, `error.rate.spiked`, `impersonation.started`, `impersonation.ended`, `export.progress`, `anomaly.detected`.

### Tests
- [ ] [`backend/test/admin/permissions.e2e-spec.ts`](../backend/test/admin/permissions.e2e-spec.ts) — every admin endpoint denied without the required permission; granted with it; SUPERADMIN bypass works; time-limited grant works and expires.
- [ ] [`backend/test/admin/audit.e2e-spec.ts`](../backend/test/admin/audit.e2e-spec.ts) — every write endpoint produces exactly one `AdminAuditLog` row with sanitized before/after; UPDATE/DELETE on the table fails with the trigger error.
- [ ] [`backend/test/admin/impersonation.e2e-spec.ts`](../backend/test/admin/impersonation.e2e-spec.ts) — start/end cycle works; cannot impersonate SUPERADMIN; cannot start while already impersonating; hard 1-hour expiry; `@DenyDuringImpersonation` routes return 403 with `IMPERSONATION_DENIED`; audit rows are tagged with `impersonating`.
- [ ] [`backend/test/admin/users.e2e-spec.ts`](../backend/test/admin/users.e2e-spec.ts) — search/filter/sort; suspend revokes sessions; bulk-suspend enqueues a BullMQ job for >50 users; delete creates `DataSubjectRequest(DELETE)` not a hard delete.
- [ ] [`backend/test/admin/flags.e2e-spec.ts`](../backend/test/admin/flags.e2e-spec.ts) — flag CRUD; cohort schema validation rejects bad JSON; kill switch overrides rollout; pub-sub invalidates cache (cross-process simulated via two service instances).
- [ ] [`backend/test/admin/gdpr.e2e-spec.ts`](../backend/test/admin/gdpr.e2e-spec.ts) — export job produces a ZIP, delete job runs after grace period, PII in audit log nulled but row preserved.
- [ ] [`backend/test/admin/exports.e2e-spec.ts`](../backend/test/admin/exports.e2e-spec.ts) — large user export (seed 5k users in a test fixture) completes without exceeding 100MB process RSS.

### Documentation
- [ ] [`backend/src/modules/admin/README.md`](../backend/src/modules/admin/README.md) — admin module map, permission catalog (mirrored from architecture §14.2), audit-log conventions, how to add a new admin endpoint, impersonation runbook, GDPR workflow.

## Implementation guidance

- **Audit interceptor must never fail loud.** If the audit write fails, log to Sentry and continue — don't break the user-facing request. But fail CI tests if it doesn't write when expected.
- **`PermissionGuard` cache invalidation** uses a Redis pub-sub channel `permissions:invalidate`. Every admin instance subscribes and clears its in-memory cache on receipt. Tested via two `INestApplication` instances in the same suite.
- **Impersonation cannot stack.** If admin A is already impersonating user U and calls `/admin/impersonation/start` for V, reject 409 `IMPERSONATION_IN_PROGRESS`. Force end-then-start.
- **Streamed CSV exports**: never use `res.write(buffer)` in NestJS controllers for large bodies. Return a ReadableStream from the controller — NestJS handles it. The streaming export job writes to R2; the controller returns the signed URL.
- **`pg_stat_statements`**: enable in Supabase via the SQL editor (Phase 22 documents). The query in `/admin/ops/db/slow-queries` filters by the app's role to avoid showing migration noise.
- **Bulk actions** with `ids > 50` always enqueue. Inline-vs-queued threshold lives in one constant. Document why 50: it's the largest count we can confidently process in <2s without blocking the HTTP thread.
- **Save-view sharing**: when `isShared=true`, anyone with the listing permission can read. Editing/deleting is owner-or-SUPERADMIN.
- **`AiUsageDaily` table**: this is a Phase 1 schema addition that Phase 11b retroactively requires. Add as a follow-up Prisma migration; do NOT amend the Phase 1 `init` migration after the fact (immutability matters). Name: `20YYMMDD_add_ai_usage_daily.sql`.

## Success criteria (verification commands)

```bash
# Build clean
pnpm --filter backend build

# Migration applies (creates AiUsageDaily on top of init)
pnpm --filter backend db:migrate

# Tests
pnpm --filter backend test --grep "admin"
# Expected: all admin specs pass.

# Seed admin permissions + a SUPERADMIN
pnpm --filter backend db:seed
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -H 'content-type: application/json' \
  -d "{\"email\":\"$ADMIN_BOOTSTRAP_EMAIL\",\"password\":\"dev-password-change-me\"}" | jq -r .accessToken)

# Whoami
curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/admin/whoami | jq
# Expected: { role: "SUPERADMIN", permissions: [...all keys...], impersonating: null }

# List users
curl -s -H "Authorization: Bearer $ACCESS" 'http://localhost:3001/api/v1/admin/users?limit=10' | jq

# Suspend a test user, then try to use that user's session
TEST_USER_ID=...
curl -s -X POST -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"reason":"abuse: spam"}' http://localhost:3001/api/v1/admin/users/$TEST_USER_ID/suspend | jq
# That user's existing JWT should now 401 on /auth/me

# Impersonation
curl -s -X POST -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d "{\"targetUserId\":\"$TEST_USER_ID\",\"reason\":\"support: investigating ticket #42\"}" \
  http://localhost:3001/api/v1/admin/impersonation/start | jq
# Use the returned token to hit /auth/me — should return the target user with impersonator field.

# Audit log shows the actions
curl -s -H "Authorization: Bearer $ACCESS" \
  'http://localhost:3001/api/v1/admin/audit?action=user.*' | jq '.data | length'
# Expected: at least 3 (suspend, impersonate.start, etc.)

# Trigger immutability: attempt direct UPDATE
docker compose exec postgres psql -U postgres -d teacher_assistant -c \
  "UPDATE \"AdminAuditLog\" SET reason='hacked' WHERE id IN (SELECT id FROM \"AdminAuditLog\" LIMIT 1);"
# Expected: ERROR: AdminAuditLog is append-only

# Streamed export
JOB=$(curl -s -X POST -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"filter":{"role":"TEACHER"}}' http://localhost:3001/api/v1/admin/exports/users | jq -r .jobId)
sleep 3
curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/admin/exports/$JOB | jq
# Expected: { status: "COMPLETED", signedUrl: "https://..." }
```

## Anti-goals (do NOT do in this phase)

- Do not build any admin frontend. Phase 17b owns that.
- Do not introduce multi-tenant `Organization` concept. Architecture §17 keeps it out of scope.
- Do not bypass the audit interceptor for "small" actions. Every admin write is audited or `@NoAudit('explicit reason')`.
- Do not query OLTP tables for live dashboard aggregates beyond the 1-second window. Use `DailyMetric`.
- Do not allow admin to change their own role or grant themselves permissions — both endpoints reject `targetUserId === currentUser.id` with `SELF_MODIFICATION_DENIED`.
- Do not let admin impersonate other admins. Block any non-TEACHER/STUDENT target with `IMPERSONATION_TARGET_INVALID`.
- Do not store impersonation tokens in `RefreshToken` family — they are short-lived access-only tokens.
- Do not log raw `before`/`after` without the sanitizer. PII leaks here would be the worst incident type the system has.

## Trade-offs

- **In-memory permission cache (60s TTL) vs always-fresh DB lookup.** The cache shaves ~1ms per request; cost is up to 60s lag on revocation. Acceptable because grants are time-limited anyway and role changes are rare.
- **Storing `before`/`after` JSON forever vs only on sensitive actions.** We store for everything because reconstructing state is the #1 use of audit logs during incidents. 7-year retention with monthly archive caps storage cost.
- **Inline-vs-queued bulk threshold at 50.** Chosen for current Fly machine specs; revisit after Phase 22 load testing. Documented as a constant in one place.
- **Admin namespace on Socket.io reuses the same gateway infrastructure as Phase 9.** Could be its own service; we keep it co-located because admin load is tiny.
- **Phase 1 schema does NOT include `AiUsageDaily`** — added as a follow-up migration here. The alternative (amending Phase 1) violates the "init migration is frozen" rule.

## Handoff to next phase

After this phase:
- `/api/v1/admin/*` is complete, audited, and tested.
- A SUPERADMIN can suspend, impersonate, search, grant, flag-toggle, export, and run GDPR workflows entirely via API.
- BullMQ scheduled jobs are running daily/hourly to keep dashboards fast.
- The audit log is provably append-only.

Phase 12 (frontend foundation) and Phase 13 (frontend data layer) are unaffected and can proceed in parallel. Phase 17b builds the admin UI on top of this API.
