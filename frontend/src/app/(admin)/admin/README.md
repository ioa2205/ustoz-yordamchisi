# Admin UI

The admin panel lives in the `(admin)` route group inside the public Next.js app.
It ships in the same bundle but code-splits per route, so the public app stays
lean. Everything renders against the live Phase 11b backend (`/api/v1/admin/*`)
and the `/admin` Socket.io namespace.

## Map

```
app/(admin)/admin/
  layout.tsx            server gate (auth + admin-tier role) → <AdminShell>
  page.tsx              redirects to /admin/overview
  error.tsx             admin-themed error boundary (shows requestId)
  not-found.tsx         admin 404
  overview/             dashboard (cards, trends, anomalies, recent activity)
  users/                virtualized list + filters + bulk actions + detail drawer
  audit/                filterable log, expandable before/after diff, CSV export
  permissions/          role × permission matrix + time-limited grants + catalog
  flags/                typed cohort form, rollout slider, kill switch
  content/              report tabs (backend stub) + post-moderation actions
  ai/                   cost dashboard, top users, prompt versions, retry, budget
  ops/queues|db|cache/  queue inspect/drain, slow queries, cache stats + purge
  gdpr/                 data-subject requests + cancel scheduled deletion
  saved-views/          (placeholder — saved views are managed in-context)

features/admin/
  api/           types.ts (hand-authored DTO mirror) + client.ts (typed facade)
  auth/          use-admin-permissions (whoami), <Can>, <PermissionGate>
  command-palette/ ⌘K palette + global shortcuts
  components/     ReasonRequiredAction, charts (Sparkline/AreaChart), skeletons
  config/        navigation.ts (sidebar groups + permissions)
  hooks/         TanStack Query hooks for every admin resource
  impersonation/ banner, start dialog, start/end mutations
  overview/      dashboard islands
  realtime/      use-admin-socket (single /admin connection)
  saved-views/   SavedViewsMenu (shared by users + audit)
  shell/         AdminShell, AdminHeader, AdminSidebar, admin-accent
  users/         table, filter bar, bulk bar, detail drawer, row actions, badges
```

## Tests (`frontend/tests/admin/`)

Playwright specs cover permission gating (SUPPORT vs SUPERADMIN), impersonation
(start → banner spans the public app → end), audit search/filter/expand/export,
large-list virtualization + bulk actions, the right-click row context menu, and
a full **axe accessibility** sweep (`a11y.spec.ts`, WCAG 2 A/AA, fails on
serious/critical). They live under `tests/` (outside the app `tsconfig` include)
so the Playwright runner transpiles them, not the app build.

**Verified green: 21/21** (10 functional + 11 a11y pages) against a live stack.

### Running the full stack + E2E locally

From the repo root (Docker + a populated `.env` required):

```bash
# 1. Infra (Postgres on host port 55432 to avoid clashes, Redis, Mailhog)
docker compose --env-file .env -f infrastructure/docker-compose.yml up -d postgres redis

# 2. Schema + base seed + E2E fixtures (accounts, 1.2k users, flags, audit log)
pnpm --filter backend exec prisma migrate deploy
pnpm --filter backend run db:seed          # ADMIN_BOOTSTRAP_EMAIL bootstraps a superadmin
pnpm --filter backend run db:seed:e2e      # superadmin/support/teacher @ustoz.test, Password123!

# 3. Backend in TEST mode (relaxes auth rate-limits so the suite isn't 429'd —
#    see AppThrottlerGuard) + worker processors for export jobs.
NODE_ENV=test WORKER_MODE=both pnpm --filter backend dev

# 4. Frontend (prod build is fastest/most stable for E2E)
pnpm --filter frontend build && pnpm --filter frontend start

# 5. Tests (Chromium once: `pnpm --filter frontend exec playwright install chromium`)
pnpm --filter frontend test:e2e            # all specs
pnpm --filter frontend test:e2e a11y       # just the accessibility sweep
```

The suite runs **serially** (`workers: 1` in `playwright.config.ts`): a single
backend instance + one `next start` saturate under parallel load, which surfaces
as slow `whoami` responses and spurious gate redirects. Account overrides:
`E2E_SUPERADMIN_EMAIL` / `_PASSWORD`, `E2E_SUPPORT_*`, `E2E_TEACHER_*`.

> Re-running the bulk-suspend / impersonation specs mutates state; reset between
> full runs with:
> `UPDATE "User" SET status='ACTIVE' WHERE email LIKE 'e2e-user-%';`
> `UPDATE "ImpersonationSession" SET "endedAt"=now() WHERE "endedAt" IS NULL;`

### Lighthouse

Public `/login`: performance 77, a11y 96, best-practices 96, SEO 100.
Authenticated `/admin/users` (heavy 1.2k-row virtualized list, dev build):
performance 56, a11y 96, best-practices 96. Authed runs need the next-auth
session cookie passed via `lighthouse --extra-headers '{"Cookie":"…"}'`.

## Theme tokens

The admin accent is a calibrated **red-orange**, applied by overriding the shared
`--accent` / `--accent-*` CSS variables on the shell root only
(`features/admin/shell/admin-accent.ts`). The public app never sees it. Every
shared UI primitive (Button, Badge, …) inherits the red automatically. Background
is `bg-zinc-50` / `dark:bg-zinc-950`.

## Adding a new admin page (checklist)

1. Create `app/(admin)/admin/<area>/page.tsx`.
2. Wrap the body in `<PermissionGate permission="…">` and gate sub-actions with
   `<Can permission="…">`.
3. Add a nav entry in `features/admin/config/navigation.ts` (with its permission).
4. Add data hooks in `features/admin/hooks` calling `adminApi` (extend
   `features/admin/api/client.ts` + `types.ts` if a new endpoint is needed —
   never add free-form `fetch`).
5. Add every visible string to `messages/{en,ru,uz}/admin.json`.
6. Reuse `ReasonRequiredAction` for any audited/destructive action.

## Permission gating

- `useAdminPermissions()` reads `/admin/whoami` (30s stale, refetch on focus).
- `<Can permission>` hides UI when the permission is missing — never disabled +
  tooltip (that leaks privilege info).
- `<PermissionGate permission>` guards whole pages (toast + redirect to overview).
- The backend enforces the same permission; the UI gate is UX, not security.

## Data layer note

`features/admin/api/types.ts` is a hand-authored mirror of the backend DTOs.
The OpenAPI codegen (`pnpm codegen:api`) only emits a `/admin/users` placeholder
today (it needs a live DB/Redis to boot NestJS). When that runs in CI, switch
`api/client.ts` to the generated `paths` and drop the hand-authored types.

## Real-time event catalogue (`/admin` namespace)

Connection is established once in `AdminShell` via `AdminSocketProvider`
(short-lived socket token; handshake requires `audit:read`). Client joins rooms
with `emit('subscribe', { room })`.

| Room               | Event                   | Effect                                  |
|--------------------|-------------------------|-----------------------------------------|
| `dashboard`        | `anomaly.detected`      | prepend to live feed + invalidate query |
| `dashboard`        | `flag.changed`          | invalidate flags                        |
| `impersonations`   | `impersonation.started` | invalidate active impersonations        |
| `impersonations`   | `impersonation.ended`   | invalidate active impersonations        |
| `exports:<jobId>`  | `export.progress`       | per-export progress (`useExportProgress`) |

> The brief also lists `queue.depth.changed` and `permission.invalidate`; the
> Phase 11b gateway does not emit these, so they are intentionally not wired.
> Permission changes are picked up by the `whoami` refetch-on-focus instead.

## Impersonation

The impersonation bearer is held in module memory and mirrored to tab-scoped
`sessionStorage` (`lib/api/impersonation-token.ts`) — never `localStorage` or a
cookie. The shared API client's auth middleware uses it for every request while
active, so the admin acts as the target across the public app. The banner is
mounted at the **root** layout so it spans both apps and **survives full page
reloads / hard navigations** within the tab (that's what makes it genuinely
persistent across the public app). It clears on end-impersonation or when the tab
closes; an expired token is dropped on read. The admin's own token is untouched
in the Auth.js cookie throughout, so ending impersonation restores them cleanly.
