# Phase 17b — Admin Frontend

> Token cost: **large** (~200–280k). Most page-heavy phase in the rebuild. The UI is the operator's daily tool — quality matters.

## Prerequisites
- Phases completed: 0–17 (especially Phase 11b admin backend, Phase 12 frontend foundation, Phase 13 frontend data layer).
- Required env vars: same as the public app; no new vars.
- Required services: backend running, Socket.io `/admin` namespace operational, DailyMetric rollups present (run `pnpm --filter backend backfill:daily-metrics` against the dev DB for realistic dashboards).

## Context for fresh session

> Paste this whole block into a new Claude Code session.

You are in the Teacher Assistant rebuild monorepo. The full backend exists, including the admin API surface from Phase 11b under `/api/v1/admin/*`. The public-facing Next.js app exists with all main features (Phases 12–17). The OpenAPI client types in `packages/types/src/api/` already include admin endpoints. The Socket.io `/admin` namespace is live and emits queue depth, error rates, impersonation events, export progress, anomalies.

This phase builds the **admin UI** as a separate route group inside the same Next.js app: `frontend/src/app/(admin)/admin/*`. Different layout, different theme accent, different middleware, permission-gated UI. Architecture reference: [`plan/01-architecture.md`](./01-architecture.md) §14 — read top to bottom. Backend reference: [`plan/phase-11b-admin-backend.md`](./phase-11b-admin-backend.md). Legacy admin UI for reference (do NOT port): [src/components/admin/](../src/components/admin/).

The legacy admin's pain points (analysis §8): generic CRUD table, no audit discipline, JSON-blob settings editor, in-memory CSV exports, no impersonation, no real-time, mostly English. This phase fixes all of those.

## Goal
Ship a production-grade admin panel that a support agent, SRE, product manager, security analyst, and founder can each use for daily work without complaining. Specifically: fast user search at 100k rows, command-palette everywhere, virtualized tables, permission-gated UI elements, persistent impersonation banner with watermark, real-time queue/anomaly dashboard via Socket.io, typed feature-flag UI (no free-form JSON), streamed CSV download with progress, full i18n.

## Deliverables (checklist)

### Routing & layout
- [ ] [`frontend/src/app/(admin)/admin/layout.tsx`](../frontend/src/app/(admin)/admin/layout.tsx) — admin shell. Different from `(app)/layout.tsx`:
  - Background color: subtle warm-gray (`bg-zinc-50` light / `bg-zinc-950` dark).
  - Accent color: `--accent-admin: oklch(0.55 0.18 25)` (a calibrated red-orange). Defined as a Tailwind CSS variable; **never used by the public app**.
  - Header bar with a permanent "ADMIN" pill (red), persistent "search anything (⌘K)" trigger.
  - Sidebar navigation grouped by category: Overview, Users, Audit, Permissions, Flags, Content, AI, Ops, GDPR, Saved Views.
  - Impersonation banner mounted at top when active (see below).
- [ ] [`frontend/src/middleware.ts`](../frontend/src/middleware.ts) — extend existing middleware: requests under `/admin/*` require an authenticated session with at least one admin-tier role; otherwise redirect to `/login?next=/admin/...`. Permission-level checks happen per-page client-side AND on the backend.
- [ ] [`frontend/src/app/(admin)/admin/page.tsx`](../frontend/src/app/(admin)/admin/page.tsx) — redirects to `/admin/overview`.
- [ ] [`frontend/src/app/(admin)/admin/error.tsx`](../frontend/src/app/(admin)/admin/error.tsx) — admin-themed error boundary. Displays `requestId` from API errors. Different copy from public app.
- [ ] [`frontend/src/app/(admin)/admin/not-found.tsx`](../frontend/src/app/(admin)/admin/not-found.tsx) — 404 with "back to overview" CTA.

### Permission-aware UI primitives
- [ ] [`frontend/src/features/admin/auth/use-admin-permissions.ts`](../frontend/src/features/admin/auth/use-admin-permissions.ts) — hook returning `{role, permissions: Set<PermissionKey>, isSuperadmin, impersonating}` from `GET /admin/whoami`. Cached via TanStack Query with 30s staleTime; revalidated on focus.
- [ ] [`frontend/src/features/admin/auth/Can.tsx`](../frontend/src/features/admin/auth/Can.tsx) — declarative gating:
  ```tsx
  <Can permission="users:suspend">
    <Button onClick={...}>Suspend</Button>
  </Can>
  ```
  Returns `null` (hides) when the permission is missing — never disabled with tooltip (leaks privilege information per architecture §14.8).
- [ ] [`frontend/src/features/admin/auth/PermissionGate.tsx`](../frontend/src/features/admin/auth/PermissionGate.tsx) — wraps a whole page; redirects to `/admin/overview` with a toast "you don't have permission" if the user lacks the required permission. Used for entire admin sub-areas.

### Command palette (mandatory)
- [ ] [`frontend/src/features/admin/command-palette/AdminCommandPalette.tsx`](../frontend/src/features/admin/command-palette/AdminCommandPalette.tsx) — `cmdk`-based. Triggers on ⌘K / Ctrl+K. Sections:
  - **Jump to user** — fetches `GET /admin/users?q=...&limit=5` debounced 200ms.
  - **Recent actions** — last 10 audit entries by current admin (read from `/admin/audit?adminId=me&limit=10`).
  - **Quick actions** — "End impersonation", "Drain queue X", "Refresh DailyMetric", "Toggle kill switch on flag Y" (filtered by permission).
  - **Navigate** — every admin route.
- [ ] [`frontend/src/features/admin/command-palette/use-command-shortcuts.ts`](../frontend/src/features/admin/command-palette/use-command-shortcuts.ts) — global keyboard handler. Also handles single-letter shortcuts: `u` (users), `a` (audit), `f` (flags), `o` (overview), `?` (help).

### Impersonation banner system
- [ ] [`frontend/src/features/admin/impersonation/ImpersonationBanner.tsx`](../frontend/src/features/admin/impersonation/ImpersonationBanner.tsx) — full-width red banner, persistent at top of EVERY page (admin and public) when `whoami.impersonating` is set:
  - "You are impersonating **Sara Yusupova (sara@school.uz)**. Started 12m ago. **22m remaining**."
  - Right side: `[End impersonation]` button.
  - Countdown ticks every second; turns yellow at <5m, red at <1m.
  - Mounted in the root `app/layout.tsx` so it shows everywhere — including the public app — while impersonating. Public app components must respect this via a "denied during impersonation" UX (e.g., the "Delete account" button is hidden).
- [ ] [`frontend/src/features/admin/impersonation/use-impersonation.ts`](../frontend/src/features/admin/impersonation/use-impersonation.ts) — mutations: `start({targetUserId, reason})` and `end()`. On `start`, swaps the stored access token for the impersonation token returned by the backend; on `end`, swaps back. Stores the admin's original token in a separate memory slot, never localStorage.
- [ ] [`frontend/src/features/admin/impersonation/StartImpersonationDialog.tsx`](../frontend/src/features/admin/impersonation/StartImpersonationDialog.tsx) — modal with target email/name display, required reason textarea (≥10 chars), explicit "I understand this is audit-logged" checkbox.

### Page: Overview / Dashboard
- [ ] [`frontend/src/app/(admin)/admin/overview/page.tsx`](../frontend/src/app/(admin)/admin/overview/page.tsx) — Server Component prefetches `GET /admin/dashboard/overview` and `GET /admin/dashboard/trends?metric=dau&range=30d`. Client islands handle real-time and interactions.
- [ ] Card grid (responsive 1/2/4 col):
  - **Users** — total + Δ24h + Δ7d (color-coded). Sparkline of 30d signups.
  - **Activity** — DAU/WAU/MAU. Sparkline 30d.
  - **AI spend MTD** — USD + % of budget. Mini progress bar.
  - **System health** — pill green/yellow/red. Hover shows BullMQ depths, Redis memory, Postgres connections, AI service health.
  - **Errors (last 1h)** — count + rate. Click → Sentry deep link.
  - **Active classrooms** — count.
- [ ] **Live anomalies feed** — top right, scrollable list, real-time via Socket.io `anomaly.detected` event.
- [ ] **Trends chart** — Recharts area chart, metric selector (DAU / signups / AI cost / errors), range selector (7d / 30d / 90d), reads `/admin/dashboard/trends`.
- [ ] **Recent admin activity** — last 20 audit entries across all admins, with admin avatar + action + target + time. Click → audit detail.

### Page: Users — list + segment builder
- [ ] [`frontend/src/app/(admin)/admin/users/page.tsx`](../frontend/src/app/(admin)/admin/users/page.tsx) — virtualized table (TanStack Table + TanStack Virtual, row height 56px, smooth at 50k rows).
- [ ] **Filter bar** (sticky):
  - Search input (debounced 250ms, queries `q` server-side).
  - Faceted filters: role, status, signup window, last-active window, has integration (Google/Eskiz/eMaktab).
  - Saved views dropdown — load/save/share segments via `/admin/saved-views?kind=users`.
- [ ] **Bulk actions bar** appears when ≥1 row selected:
  - Suspend / Unsuspend / Force logout / Export selected.
  - When count >50, the action enqueues a BullMQ job; show progress modal subscribed via Socket.io `export.progress`.
- [ ] **Columns**: avatar+name, email, role, status pill, last active (relative + tooltip absolute), classrooms count, integrations badges, signup date. Right-click context menu mirrors row-action menu.
- [ ] **Row action menu** (each gated):
  - Open detail drawer
  - Impersonate (`users:impersonate`)
  - Suspend / Unsuspend (`users:suspend`)
  - Force logout (`users:force_logout`)
  - Reset password (`users:reset_password`)
  - Schedule delete (`users:delete`)
  - Export single user data (`gdpr:export`)
- [ ] **Empty state** with skeleton during loading, helpful copy when filters return 0 rows, "clear filters" CTA.

### Page: Users — detail drawer
- [ ] [`frontend/src/features/admin/users/UserDetailDrawer.tsx`](../frontend/src/features/admin/users/UserDetailDrawer.tsx) — slide-in from the right, 720px wide on desktop, full screen on mobile.
- [ ] Tabs:
  1. **Profile** — read-only profile fields, edit dialogs for individually editable items.
  2. **Timeline** — virtualized; cursor-paginated `/admin/users/:id/timeline`. Event types color-coded (session=blue, ai=purple, content=green, audit=red).
  3. **Sessions** — active sessions list with "force logout this device" / "force logout all" buttons.
  4. **AI usage** — last 30 days, by feature + model. Cost chart. Top prompts (truncated to 200 chars).
  5. **Content** — lesson plans, resources, presentations, quizzes created. Quick-preview.
  6. **Classrooms** — list of classrooms with student counts.
  7. **Notes** — pinned notes first, then chronological. Inline add note. Each note shows author avatar.
  8. **Lifecycle** — suspend/unsuspend, role change (gated), schedule delete, restore. Each action requires a reason text input.
  9. **Permissions** — current grants list, "grant time-limited permission" dialog (SUPERADMIN only).

### Page: Audit log
- [ ] [`frontend/src/app/(admin)/admin/audit/page.tsx`](../frontend/src/app/(admin)/admin/audit/page.tsx) — virtualized table.
- [ ] Filter bar: admin (typeahead), action (typeahead with all known action keys from `/admin/audit/actions`), targetType, target ID, impersonating, date range, full-text query.
- [ ] Each row: admin avatar + name, action pill (color by category), target, reason (truncated), time. Expandable to show `before`/`after` JSON diff (using a lightweight JSON diff component).
- [ ] "Export current filter" button → `POST /admin/audit/exports`, shows progress, links signed URL when ready.
- [ ] Saved views supported (kind=`audit`).

### Page: Permissions
- [ ] [`frontend/src/app/(admin)/admin/permissions/page.tsx`](../frontend/src/app/(admin)/admin/permissions/page.tsx) — two-tab layout.
- [ ] Tab **Roles**: matrix view — rows are roles, columns are permission keys grouped by category. Checkboxes. Save changes (single PATCH per role). Only SUPERADMIN can edit.
- [ ] Tab **Active grants**: list of non-expired, non-revoked `AdminGrant` rows. Columns: grantee, permission, granter, reason, expires in. "Revoke" button. "New grant" button → dialog (grantee typeahead, permission select, expires-in select max 24h, reason required ≥10 chars).
- [ ] Read-only "Permission catalog" sidebar accordion grouping all keys with descriptions (mirrors §14.2).

### Page: Feature flags
- [ ] [`frontend/src/app/(admin)/admin/flags/page.tsx`](../frontend/src/app/(admin)/admin/flags/page.tsx) — card grid.
- [ ] Each flag card:
  - Header: key + description + last-updated-by avatar.
  - Toggle: enabled / disabled (instant save with optimistic UI).
  - Slider: rollout percent (0–100). Live evaluation preview: "≈X% of TEACHER users will see this."
  - Cohort filter: a typed form generated from the per-flag Zod schema (no free-form JSON). Empty = all users.
  - Kill switch: red toggle, separate from enabled. Confirmation dialog. Permission: `flags:killswitch`.
  - "View 7-day eval count" small link (placeholder for v2; v1 shows just current state).
- [ ] "New flag" button is hidden (flags are added in code via the union; the UI cannot create new keys).

### Page: Content moderation
- [ ] [`frontend/src/app/(admin)/admin/content/page.tsx`](../frontend/src/app/(admin)/admin/content/page.tsx) — two-pane: list of reports on the left, selected report's full content on the right.
- [ ] Actions: hide, unhide, delete, dismiss report. Each captures a reason.
- [ ] Separate tab for AI-flagged content (`/admin/content/ai-flags`).

### Page: AI operations
- [ ] [`frontend/src/app/(admin)/admin/ai/page.tsx`](../frontend/src/app/(admin)/admin/ai/page.tsx) — three sections:
  - **Cost dashboard** — stacked area chart of daily AI spend, group-by selector (feature / model / user). Reads `/admin/ai/costs`.
  - **Top users (last 7d)** — table, with per-user cost; click → user detail drawer.
  - **Prompt versions** — table: feature × active version × last changed. Read-only (changes are code-deployed).
  - **Manual retry** — paste a `jobId` or pick from a list of recent failures; retry button.
  - **Budget** — current daily budget vs MTD spend; "override today's budget" dialog (gated `ai:override_budget`).

### Page: Ops — Queues
- [ ] [`frontend/src/app/(admin)/admin/ops/queues/page.tsx`](../frontend/src/app/(admin)/admin/ops/queues/page.tsx) — per-queue card grid with live updates via Socket.io `queue.depth.changed`.
- [ ] Each card: queue name, depth (gauge), active count, completed/24h, failed/24h, dead-letter count. Click → queue detail with paginated job list (state filter).
- [ ] Job detail dialog: payload (sanitized), error (if any), retry / discard buttons.
- [ ] "Drain queue" button gated and double-confirmed.

### Page: Ops — Database
- [ ] [`frontend/src/app/(admin)/admin/ops/db/page.tsx`](../frontend/src/app/(admin)/admin/ops/db/page.tsx) — two sections:
  - **Slow queries** — table from `pg_stat_statements`: query (truncated), mean exec time, calls, rows. Sortable.
  - **Connections** — current `pg_stat_activity` summary: state counts, longest-running query.

### Page: Ops — Cache
- [ ] [`frontend/src/app/(admin)/admin/ops/cache/page.tsx`](../frontend/src/app/(admin)/admin/ops/cache/page.tsx) — stats card + key deletion form. Pattern input refuses raw `*`; previews matched key count before delete.

### Page: GDPR
- [ ] [`frontend/src/app/(admin)/admin/gdpr/page.tsx`](../frontend/src/app/(admin)/admin/gdpr/page.tsx) — list of `DataSubjectRequest` rows. Filter by kind/status. Each row shows the user, kind, status, requestedAt, scheduledFor (for DELETE), handler.
- [ ] Detail dialog: full timeline of the request, signed-URL download link for completed exports, "cancel deletion" button (gated, only for `status=PENDING, kind=DELETE`).

### Saved views shared registry
- [ ] [`frontend/src/features/admin/saved-views/SavedViewsMenu.tsx`](../frontend/src/features/admin/saved-views/SavedViewsMenu.tsx) — reusable dropdown component used on users + audit pages. Includes "Save current filter as view…" with name + shared toggle.

### Real-time wiring
- [ ] [`frontend/src/features/admin/realtime/use-admin-socket.ts`](../frontend/src/features/admin/realtime/use-admin-socket.ts) — connects to `/admin` namespace once at admin shell mount. Auth token via the standard socket auth flow from Phase 17.
- [ ] Subscribes to: `queue.depth.changed`, `anomaly.detected`, `impersonation.started`, `impersonation.ended`, `export.progress`. Dispatches to TanStack Query cache invalidation and toast notifications.

### i18n
- [ ] [`frontend/messages/en/admin.json`](../frontend/messages/en/admin.json), [`messages/ru/admin.json`](../frontend/messages/ru/admin.json), [`messages/uz/admin.json`](../frontend/messages/uz/admin.json) — every visible string. Audit log action keys get human-readable labels (`user.suspend` → `Suspended user` / `Заблокировал пользователя` / `Foydalanuvchini bloklagan`).
- [ ] Date formatting via `next-intl` for all relative + absolute times. Tashkent locale defaults.

### Accessibility
- [ ] Keyboard: every action reachable without mouse. Focus visible. Escape closes drawers/dialogs. Tab order makes sense.
- [ ] Screen-reader labels on every icon-only button.
- [ ] Color contrast AA on all admin pages, including the red accent.
- [ ] Reduced-motion respected (Framer Motion `useReducedMotion`).

### Tests
- [ ] [`frontend/tests/admin/permissions.spec.ts`](../frontend/tests/admin/permissions.spec.ts) — Playwright: a SUPPORT user does NOT see role-change buttons, role-matrix page, or kill-switch toggles; SUPERADMIN sees everything.
- [ ] [`frontend/tests/admin/impersonation.spec.ts`](../frontend/tests/admin/impersonation.spec.ts) — Playwright: start impersonation → banner visible → navigate to a destructive page → action hidden → end impersonation → banner gone.
- [ ] [`frontend/tests/admin/audit.spec.ts`](../frontend/tests/admin/audit.spec.ts) — Playwright: search, filter, expand diff, request export, banner updates when export completes (via simulated socket event).
- [ ] [`frontend/tests/admin/users.spec.ts`](../frontend/tests/admin/users.spec.ts) — Playwright: search 1000+ user fixture, virtualization renders smoothly (frame budget check via DevTools-style perf assertion), bulk suspend of 5 users works.

### Documentation
- [ ] [`frontend/src/app/(admin)/admin/README.md`](../frontend/src/app/(admin)/admin/README.md) — admin UI map, theme tokens, how to add a new admin page (checklist), permission gating pattern, real-time event catalogue.

## Implementation guidance

- **Theme separation:** the admin red accent is defined as a CSS variable inside `(admin)/admin/layout.tsx`'s scope only. The public app never sees `--accent-admin`. Easier to enforce than convention.
- **Virtualization is mandatory** for any list >100 rows. TanStack Virtual (the React adapter for `@tanstack/virtual-core`) integrates cleanly with TanStack Table.
- **Optimistic mutations:** for low-risk actions (toggle flag enabled, edit note). Pessimistic for destructive (suspend, delete, drain queue) — always show a confirm dialog and wait for backend success.
- **Reason-required actions:** centralize the dialog pattern in `<ReasonRequiredAction>` with consistent UX: title, target, reason textarea (≥10 chars validation), "I understand this is logged" checkbox, primary button disabled until both pass.
- **Permission cache UX:** the `whoami` hook refetches on focus; you can also invalidate it via the `permission.invalidate` Socket.io event so a grant given mid-session takes effect without reload.
- **CSV download flow:** never download via the browser directly. The pattern: POST to `/admin/exports/...` → get `jobId` → subscribe to `export.progress` via socket → when complete, the backend returns a signed URL → window.location = signedUrl. The progress modal blocks navigation until the user dismisses.
- **Avoid `prompt()` / `confirm()`:** native dialogs ugly the admin UX. Use shadcn `AlertDialog`.
- **Diff component:** for audit `before`/`after`, use a small custom JSON diff with collapsed keys by default. Don't pull a heavyweight library; this is one page.
- **Server Components vs Client:** the overview page uses Server Components for the initial fetch (faster TTFB); interactive pieces are client islands. Users/audit pages are mostly client (heavy interaction).

## Success criteria (verification commands)

```bash
# Build clean
pnpm --filter frontend build

# Typecheck (admin types are part of the same TS project; should be clean)
pnpm --filter frontend typecheck

# Run dev
pnpm --filter frontend dev &
# Open http://localhost:3000/admin — must redirect to /login when unauthenticated.

# Login as SUPERADMIN via /login, then visit /admin/overview
# Inspect: every card renders within 500ms, the trends chart renders, anomalies feed connects via WS.

# Smoke flow: user search → open detail drawer → suspend → confirm via reason dialog → see banner toast → see audit row appear in /admin/audit.

# Impersonation flow: pick a TEACHER user → impersonate → land in /dashboard (public app) with red banner up top → try to delete account (button hidden) → end impersonation → banner gone, back to admin.

# Playwright
pnpm --filter frontend test:e2e -- admin/

# Lighthouse for /admin/overview
pnpm dlx lighthouse http://localhost:3000/admin/overview --only-categories=performance,accessibility
# Targets: Performance ≥ 90, Accessibility = 100.
```

## Anti-goals (do NOT do in this phase)

- Do not create new backend endpoints. If you need data the API doesn't expose, stop and amend Phase 11b.
- Do not allow free-form JSON editing of feature flags. Each flag's cohort schema is typed.
- Do not show disabled buttons with "you don't have permission" tooltips. Hide them.
- Do not add admin pages for features not in Phase 11b — no payments admin, no multi-org admin, no SSO admin.
- Do not skip the impersonation banner in the public app routes. It must be at the root layout level.
- Do not allow CSV export to happen synchronously. Always job-queued + progress UI.
- Do not download exports automatically — present the URL, let the user click. (Some browsers block auto-downloads anyway.)
- Do not localize numbers/dates manually. Use `next-intl` formatters.

## Trade-offs

- **Same Next.js app vs separate admin SPA:** we share the public app. Pros: shared design system, shared auth context, shared types, shared deploy. Cons: admin bundle bloats the public app a bit. The route-group split with code-splitting keeps the public bundle clean — admin chunks load only when the user navigates there.
- **Red accent vs muted neutral:** we picked red because admins make decisions with permanent consequences (impersonate, delete). Visual friction is a feature.
- **Hide vs disable-with-tooltip:** hiding is stricter. Trade-off: a curious user can't discover what they're missing — which is exactly the point.
- **TanStack Virtual vs server-side rendered pages:** we client-render lists for snappy interaction. Initial paint is slower for huge lists; we accept that for the back-office UI where users are logged in and waiting a beat is fine.
- **Real-time via Socket.io vs polling:** real-time for queue/anomaly/export progress where lag is jarring; polling (TanStack Query refetchInterval) for slow-moving data like the user list.

## Handoff to next phase

After this phase:
- The admin frontend is fully usable end-to-end against the live backend.
- Permission gating is consistent across UI and API.
- Impersonation flow works including the persistent banner across the public app.
- Streamed exports work with progress UI.
- The admin namespace on Socket.io drives the live dashboards.
- Tests cover permission gating, impersonation, audit search, and large-list virtualization.

Phase 18 (marketing pages) is unaffected. Phase 19 (testing pass) adds cross-cutting admin coverage. Phase 21 (security hardening) includes an admin-specific threat-model exercise.
