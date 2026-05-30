# Admin backend (`/api/v1/admin/*`)

Phase 11b. The complete admin REST API the Phase 17b admin frontend consumes to
operate the platform. Architecture reference: `plan/01-architecture.md` §14
(admin panel), §8 (RBAC + impersonation), §2 (admin tables).

## Module map

`AdminModule` is a dynamic module (`AdminModule.forRoot({ enableProcessors })`,
mirroring `JobsModule`) that mounts nine sub-modules:

| Sub-module | Path prefix | Responsibility |
|---|---|---|
| `AdminController` | `/admin/whoami` | Caller's effective role + permissions |
| `dashboard` | `/admin/dashboard/*` | Snapshots, trends, system health, anomalies |
| `users` | `/admin/users/*` | User lifecycle, search, timeline, bulk actions |
| `impersonation` | `/admin/impersonation/*` | Start/end/list impersonation sessions |
| `audit` | `/admin/audit/*` | Audit search, detail, action counts, export |
| `permissions` | `/admin/permissions/*` | Role→permission mapping, time-limited grants |
| `flags` | `/admin/flags/*` | Feature flags, cohorts, kill switch |
| `content` | `/admin/content/*` | Community-post moderation |
| `ai` | `/admin/ai/*` | AI cost insights, job retries, budget override |
| `ops` | `/admin/ops/*` | Queue health, slow queries, cache management |
| `support` | `/admin/users/:id/notes`, `/admin/saved-views` | Internal notes, saved views |
| `gdpr` | `/admin/gdpr/*` | GDPR export/delete workflows |
| `exports` | `/admin/exports/*` | Streamed CSV exports |
| `realtime` | `/admin` Socket.io namespace | Live dashboard / impersonation / export feeds |

Cross-cutting: `services/audit.service.ts` (append-only audit writer),
`jobs/admin-job-runner.service.ts` (every scheduled/async job), `admin-queue.processor.ts`
(BullMQ `admin` queue dispatcher), `jobs/admin-jobs.scheduler.ts` (cron registration).

## Permission catalog (architecture §14.2)

Permissions are seeded by `prisma/seed.ts`. `SUPERADMIN` bypasses all checks.

| Key | Roles (besides SUPERADMIN) |
|---|---|
| `users:read` | SUPPORT, OPS, PRODUCT_VIEWER, SECURITY, ADMIN |
| `users:suspend` | SUPPORT, ADMIN |
| `users:role_change` | ADMIN |
| `users:delete` | — (SUPERADMIN only) |
| `users:impersonate` | SUPPORT |
| `users:force_logout` | SUPPORT, ADMIN |
| `users:reset_password` | SUPPORT, ADMIN |
| `users:export_data` | ADMIN |
| `ai:view_costs` | OPS, PRODUCT_VIEWER, ADMIN |
| `ai:retry_jobs` | OPS, ADMIN |
| `ai:override_budget` | ADMIN |
| `flags:read` | SUPPORT, OPS, PRODUCT_VIEWER, SECURITY, ADMIN |
| `flags:write` | ADMIN |
| `flags:killswitch` | OPS, ADMIN |
| `audit:read` | SECURITY, ADMIN |
| `audit:export` | SECURITY, ADMIN |
| `content:moderate` | SUPPORT, ADMIN |
| `ops:queue_admin` | OPS, ADMIN |
| `ops:cache_admin` | OPS, ADMIN |
| `ops:db_inspect` | OPS, ADMIN |
| `gdpr:export` | SUPPORT, SECURITY, ADMIN |
| `gdpr:delete` | SECURITY, ADMIN |
| `support:notes_write` | SUPPORT, ADMIN |
| `grants:create` | — (SUPERADMIN only) |

Time-limited `AdminGrant` rows extend a user's effective set for ≤ 24h. The
`PermissionGuard` caches the role bundle for 60s; grants are looked up fresh.
Cache invalidation: publish a role name (or `all`) on the Redis channel
`rbac:role-perms:invalidate`.

## Audit-log conventions

Every admin write is recorded in `AdminAuditLog`, which is **append-only** —
Postgres triggers (`admin_audit_log_no_update` / `admin_audit_log_no_delete`)
reject `UPDATE`/`DELETE`.

- `@AuditAction('domain.verb')` on a route → `AuditInterceptor` writes one row
  on success, one `domain.verb.failed` row on error.
- `@AuditCapture('before' | 'after' | 'both' | 'none')` — defaults to `both`.
  `after` falls back to the response body; `before` is supplied by the handler
  via the `@AuditContext()` object.
- `@NoAudit('reason')` — explicitly opts a route out (read-only `GET`s).
- **Startup check**: `AdminModule.onModuleInit` fails fatally if any `admin/*`
  route declares neither `@AuditAction` nor `@NoAudit`.
- `before`/`after` JSON is PII-sanitized at write time (`AuditService`): keys
  matching `password|token|secret|…`, the exact keys `email`/`phone`, and raw
  R2 object keys are redacted.
- When the actor is impersonating, `adminId` is the **real** admin and
  `impersonating` holds the impersonated user id.

## Adding a new admin endpoint

1. Add the route to the relevant sub-module controller.
2. Declare `@RequirePermission('...')` (or rely on a service-level check for
   conditional permissions).
3. Declare `@AuditAction('...')` for writes, or `@NoAudit('reason')` for reads —
   **the process will not boot otherwise.**
4. For writes, accept `@AuditContext()` and set `targetType` / `before` / `after`.
5. Validate input with a Zod schema + `ZodValidationPipe`.
6. Never write a domain table directly — funnel through the owning module's
   service. Admin-owned tables (`AdminGrant`, `UserNote`, `FeatureFlag`,
   `DataSubjectRequest`, `AdminSavedView`) are written directly.

## Impersonation runbook

- `POST /admin/impersonation/start` `{ targetUserId, reason }` — `reason` ≥ 10
  chars. Only `TEACHER`/`STUDENT` targets (`IMPERSONATION_TARGET_INVALID`
  otherwise). Cannot stack (`IMPERSONATION_IN_PROGRESS`). Returns an
  access-only token (never in the refresh-token family) capped at
  `IMPERSONATION_MAX_MINUTES` (≤ 60 default).
- `POST /admin/impersonation/end` — uses the impersonation token context;
  marks `ImpersonationSession.endedAt`. `JwtStrategy` then rejects the token.
- The `expire-impersonations` job (every minute) ends sessions past `expiresAt`
  as defense in depth.
- `@DenyDuringImpersonation()` routes return 403 `IMPERSONATION_DENIED`.
- Both start and end are audited; the `admin:events` Redis channel emits
  `impersonation.started` / `impersonation.ended` for the live admin feed.

## GDPR workflow

- `POST /admin/gdpr/users/:id/export` — creates `DataSubjectRequest(EXPORT)`,
  enqueues `gdpr-export` (collects the user's data, uploads to R2, emails a
  signed URL).
- `POST /admin/gdpr/users/:id/delete` — creates `DataSubjectRequest(DELETE,
  scheduledFor = now + GDPR_DELETE_GRACE_DAYS)` and suspends the user
  immediately.
- The `gdpr-delete` job (daily) hard-deletes users whose grace window elapsed.
  Audit rows are preserved — PII never reaches them (the sanitizer redacts it
  at write time).
- `POST /admin/gdpr/requests/:id/cancel` cancels a still-`PENDING` request.

## Scheduled jobs (`admin` BullMQ queue)

Registered by `AdminJobsScheduler` on bootstrap; processed by
`AdminQueueProcessor` in worker mode.

| Job | Cron | Purpose |
|---|---|---|
| `compute-daily-metrics` | `30 0 * * *` | Roll the previous day into `DailyMetric` |
| `compute-ai-usage-daily` | `15 0 * * *` | Roll `AiUsageEvent` into `AiUsageDaily` |
| `detect-anomalies` | `0 * * * *` | Cheap anomaly checks → `admin:anomalies` stream |
| `expire-impersonations` | `* * * * *` | End expired impersonation sessions |
| `archive-audit-monthly` | `0 4 1 * *` | Delete `AdminAuditLog` rows > 2 years old |
| `gdpr-delete` | `0 3 * * *` | Execute due scheduled deletions |

The `archive-audit-monthly` job is the only sanctioned path that drops and
recreates the `AdminAuditLog` immutability triggers — inside a single
transaction.

## Backfill

`backend/scripts/backfill-daily-metrics.ts` computes `DailyMetric` rows for a
historical date range (first-run bootstrap of the dashboard).

## Known follow-ups

- GDPR export ships a single JSON document; the multi-file ZIP is a follow-up.
- Streamed CSV exports assemble in memory then upload; a Postgres-cursor →
  multipart stream is the documented next step (well within budget at current
  data volumes).
- `archive-audit-monthly` deletes old rows; Parquet export to the archive
  bucket lands with Phase 20 observability.
