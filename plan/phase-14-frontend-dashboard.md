# Phase 14 — Frontend Dashboard, Navigation, Command Palette

> Token cost: **medium** (~40–60k).

## Prerequisites
- Phases completed: 0–13.

## Context for fresh session

The app shell is styled (Phase 12), the data layer is typed and toast-wired (Phase 13). The current `/dashboard` is a skeleton placeholder; settings pages are real but minimal. Architecture reference: §9.

This phase ships the dashboard the teacher actually sees on login — a coherent landing page that surfaces today's classes, recent library, quick actions, and recent activity — plus the global command palette (`Cmd/Ctrl+K`) that becomes the navigation backbone.

## Goal
- `/dashboard` is a real, data-driven page.
- A command palette navigates everywhere, searches lessons/students/classrooms, and runs actions.
- The global keyboard shortcut works on every page.
- A notifications drawer surfaces real activity.

## Deliverables (checklist)

### Dashboard
- [ ] [`(app)/dashboard/page.tsx`](../frontend/src/app/(app)/dashboard/page.tsx) — server component. Prefetches:
  - `GET /api/v1/users/me`
  - `GET /api/v1/calendar/events?from=today&to=today+1d`
  - `GET /api/v1/library?limit=5&sort=updatedAt`
  - `GET /api/v1/classrooms?limit=5`
- [ ] Layout sections (client components consuming dehydrated state):
  - **Greeting**: `Hello, ${fullName}` + a "morning briefing" CTA that enqueues the AI morning-briefing job and streams the result to the card (via `useJob`).
  - **Today's classes**: a list of `CalendarEvent` with type=lesson, ordered by start time, each clickable to the classroom view.
  - **Recent library**: card grid of last 5 lesson plans / resources, with a `+` floating action button that opens the command palette pre-filtered to "Create…".
  - **Classrooms**: card per active classroom with student count + the latest risk-score delta if available.
  - **Quick actions**: links to Lesson Copilot, Resource Generator, Gradebook, ClassScribe.
- [ ] Empty states for every section (no classes today; no library; no classrooms).
- [ ] Responsive: 1-col mobile, 2-col tablet, 3-col desktop.

### Command palette
- [ ] [`frontend/src/components/command/CommandPalette.tsx`](../frontend/src/components/command/CommandPalette.tsx) — shadcn `Command` primitive. Triggered by Zustand UI store's `commandPaletteOpen`.
- [ ] Global hotkey: `useHotkeys('mod+k', () => uiStore.setCommandPaletteOpen(true))`.
- [ ] Sections:
  - **Actions**: "New lesson", "New resource", "New classroom", "Start class scribe session", "Toggle theme", "Switch language" (en/ru/uz).
  - **Navigate**: every sidebar destination, with icon + label.
  - **Search**: debounced free-text against `/library?q=`, `/students?q=`, `/classrooms?q=` (run in parallel via `useQueries`). Up to 5 results per group.
- [ ] Keyboard navigation: arrow keys + enter + esc.

### Notifications drawer
- [ ] [`frontend/src/components/notifications/NotificationsDrawer.tsx`](../frontend/src/components/notifications/NotificationsDrawer.tsx) — shadcn `Sheet`. List of notifications backed by `/api/v1/notifications` (a new backend endpoint we *do* implement in this phase — simple read-only list of activity items: "Job X completed", "Risk score changed for student Y", etc.; backend feeds it from `ActivityLog`).
- [ ] Real-time tail: subscribes to Socket.io `/notifications` namespace, prepends new items.
- [ ] Mark-as-read endpoint: `PATCH /api/v1/notifications/:id/read`.
- [ ] Badge on the bell in `<TopBar>` shows unread count.

### Backend notifications endpoint
- [ ] [`backend/src/modules/notifications/notifications.controller.ts`](../backend/src/modules/notifications/notifications.controller.ts) — extends Phase 11's notifications module with:
  - `GET /api/v1/notifications?cursor=&unreadOnly=`
  - `PATCH /api/v1/notifications/:id/read`
  - `POST /api/v1/notifications/read-all`
- [ ] [`backend/prisma/migrations/<n>_add_notifications_table/`](../backend/prisma/migrations/) — add a `Notification` table:
  ```prisma
  model Notification {
    id          String   @id @default(cuid())
    userId      String
    type        String   // 'job_completed', 'risk_changed', 'intervention_suggested', etc.
    title       String
    body        String?
    payload     Json     @default("{}")
    readAt      DateTime?
    createdAt   DateTime @default(now())
    @@index([userId, readAt])
    @@index([userId, createdAt])
  }
  ```
- [ ] Emit notifications from existing event sources: BullMQ `completed` events for AI jobs, risk-recompute level changes, summary-ready events. Wire emission in each producer module.

### Search-on-server endpoints
- [ ] If not already exposed: `GET /api/v1/library?q=`, `/students?q=`, `/classrooms?q=` with `q` ≤ 2-char minimum, Postgres `tsvector` ranking. Already partially in Phase 7/8; ensure consistent contract.

### Tests
- [ ] [`frontend/test/dashboard.e2e.ts`](../frontend/test/dashboard.e2e.ts) — Playwright: login → dashboard renders → today's classes shows correct count → quick action navigates.
- [ ] [`frontend/test/command-palette.spec.ts`](../frontend/test/command-palette.spec.ts) — `Cmd+K` opens; arrow nav; enter triggers action.
- [ ] [`backend/test/notifications/read.e2e-spec.ts`](../backend/test/notifications/read.e2e-spec.ts) — list / mark-read / unread count.

## Implementation guidance

- **`useHotkeys`** lives in `react-hotkeys-hook` — add the dep. Scope to global; ignore when an input is focused.
- **Server-side prefetch + client component composition** is the App Router idiom. Stick to it; don't replicate state on the client.
- **Notifications real-time**: connect to `/notifications` namespace once at AppShell mount, alongside `/jobs`. Both share the socket token.
- **Don't overload the dashboard.** Five sections, no more. The morning-briefing CTA can be a single AI-generated paragraph; do not turn it into a chat.
- **Command palette focus-trap**: the shadcn primitive handles it. Verify with a screen reader.

## Success criteria (verification commands)

```bash
pnpm dev   # turbo brings up everything

# Manual flows:
# 1. /dashboard renders all five sections with real data.
# 2. Cmd/Ctrl+K opens palette; typing "math" surfaces classroom + library + students.
# 3. "Toggle theme" action works.
# 4. Trigger an AI lesson generation; notification arrives in bell.
# 5. Mark all read → badge clears.

# Tests
pnpm --filter frontend test
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not build feature pages. Phases 15–17.
- Do not implement an in-app chat. Out of scope.
- Do not implement push notifications. Roadmap.

## Handoff to next phase
Dashboard + nav + command palette + notifications complete. Phase 15 builds the Lesson Copilot, Resource Generator, Presentation Builder, and Library pages.
