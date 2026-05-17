# Phase 13 — Frontend Data Layer (OpenAPI client + TanStack Query patterns)

> Token cost: **medium** (~40–60k).

## Prerequisites
- Phases completed: 0–12.

## Context for fresh session

By now the backend has Swagger at `/api/v1/docs` with the full OpenAPI document. The frontend has a hand-written `fetcher.ts` from Phase 4. Architecture reference: §9 (frontend data layer). This phase replaces hand-written API calls with a typed client generated from the backend's OpenAPI spec, then standardizes the query/mutation patterns that every feature page uses.

## Goal
- A CI step generates `packages/types/src/api/*.ts` from the backend's OpenAPI document.
- A `frontend/src/lib/api/client.ts` wraps the generated client with: auth header injection, refresh-on-401, error normalization, telemetry hooks.
- A canonical query/mutation pattern (hooks like `useClassrooms`, `useCreateClassroom`) is established and documented.
- A unified toast/error pipeline (Sonner) reports failures with `requestId`.
- All Phase 4 hand-written API calls are deleted.

## Deliverables (checklist)

### OpenAPI generation
- [ ] [`scripts/codegen-api.ts`](../scripts/codegen-api.ts) — script that:
  1. Spins up the backend in `test` mode just long enough to dump the OpenAPI spec via `app.getHttpAdapter().getInstance().swagger()` (or NestJS's `SwaggerModule.createDocument`).
  2. Writes `packages/types/src/api/openapi.json`.
  3. Runs `openapi-typescript packages/types/src/api/openapi.json -o packages/types/src/api/schema.ts`.
- [ ] [`scripts/codegen-api.sh`](../scripts/codegen-api.sh) — invokes the TS script via tsx; called by `pnpm codegen:api`.
- [ ] CI runs `pnpm codegen:api` and fails if there's a diff (drift between OpenAPI and committed types).
- [ ] [`packages/types/package.json`](../packages/types/package.json) — adds dev dep `openapi-typescript`. `build` script: `tsc -p .`.

### Client wrapper
- [ ] [`frontend/src/lib/api/client.ts`](../frontend/src/lib/api/client.ts) — uses `openapi-fetch` against the generated `schema.ts`:
  ```ts
  import createClient from 'openapi-fetch';
  import type { paths } from '@app/types/api/schema';
  export const api = createClient<paths>({ baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL });
  ```
  Plus:
  - Auth middleware: attaches `Authorization: Bearer ${session.accessToken}`.
  - 401-handling middleware: calls `signIn`-side refresh once; on second 401, signs out.
  - Telemetry middleware: pushes `{requestId, durationMs, status}` to Sentry breadcrumbs.
- [ ] [`frontend/src/lib/api/error.ts`](../frontend/src/lib/api/error.ts) — `ApiError` class with the standard envelope shape; `isApiError(e)`; `humanizeError(e, locale)` returns a translated message using `next-intl` and the error code.

### Query patterns
- [ ] [`frontend/src/lib/query/keys.ts`](../frontend/src/lib/query/keys.ts) — typed key factory:
  ```ts
  export const qk = {
    me: () => ['me'] as const,
    classrooms: {
      list: (params: ListParams) => ['classrooms', 'list', params] as const,
      detail: (id: string) => ['classrooms', 'detail', id] as const,
      dashboard: (id: string) => ['classrooms', 'dashboard', id] as const,
    },
    // ... per domain
  };
  ```
- [ ] [`frontend/src/lib/query/client.ts`](../frontend/src/lib/query/client.ts) — QueryClient with defaults from architecture §9. Global `onError` pipes to toast.
- [ ] One canonical example per pattern, copied into `frontend/src/features/_examples/`:
  - **Read list**: `useClassrooms.ts` with cursor pagination via `useInfiniteQuery`.
  - **Read detail**: `useClassroom.ts`.
  - **Optimistic mutation**: `useFavoriteToggle.ts` (toggles `LibraryFavorite`).
  - **Pessimistic mutation with job-status follow-up**: `useGenerateLesson.ts` — enqueues, returns `jobId`, hook returns `{ status, result }` by polling `/jobs/:id` OR by subscribing to `/jobs` socket (preferred).

### Hooks per feature
- [ ] [`frontend/src/features/<feature>/hooks/`](../frontend/src/features/) — one folder per backend module. Phase 13 ships skeletons:
  - users: `useMe`, `useUpdateProfile`, `useUpdatePreferences`.
  - classrooms: `useClassrooms`, `useClassroom`, `useCreateClassroom`, `useUpdateClassroom`, `useArchiveClassroom`.
  - students: `useStudents`, `useCreateStudent`, `useBulkCreateStudents`.
  - assignments, grades, attendance, syllabus, interventions, lessons, resources, presentations, quizzes, library, calendar, community, scribe, files, notifications, admin.
- [ ] **Don't implement business logic in hooks beyond the API call.** Pages compose hooks; hooks are tiny.

### Toast / error pipeline
- [ ] Sonner mounted in root layout (Phase 12).
- [ ] `QueryClient` `onError` formats `ApiError` into a toast: title from `error.code` translation, description from `error.message`, footer "Reference: ${requestId}".
- [ ] Forms use `react-hook-form` + Zod; on submit failure with `VALIDATION_ERROR.details`, errors are mapped back to field paths via a helper `applyServerValidationErrors(form, details)`.

### Job-status hook
- [ ] [`frontend/src/lib/jobs/useJob.ts`](../frontend/src/lib/jobs/useJob.ts) — given a `jobId`, returns `{ status, progress, result, error }`. Internally: if Socket.io is connected and subscribed to `/jobs`, returns event-driven state; else falls back to TanStack polling.
- [ ] [`frontend/src/lib/jobs/JobsSocketProvider.tsx`](../frontend/src/lib/jobs/JobsSocketProvider.tsx) — establishes the Socket.io connection at app-shell mount; mints socket token via `/auth/socket-token`; reconnects on token expiry.

### Cleanup
- [ ] Delete the hand-written `frontend/src/lib/api/fetcher.ts`, `users.ts`, etc. from Phase 4. All callers migrate to `api.GET('/users/me', ...)`.

### Tests
- [ ] [`frontend/test/lib/api/client.spec.ts`](../frontend/test/lib/api/client.spec.ts) — Vitest unit: mock fetch, assert auth header attachment, 401-refresh behavior, error normalization.
- [ ] [`frontend/test/lib/jobs/useJob.spec.ts`](../frontend/test/lib/jobs/useJob.spec.ts) — both polling and socket paths.
- [ ] [`frontend/test/lib/query/keys.spec.ts`](../frontend/test/lib/query/keys.spec.ts) — type-only test ensuring keys are tuples (so TS narrows them in cache invalidation).

## Implementation guidance

- **`openapi-fetch` vs. `openapi-typescript-codegen`**: the former produces tiny runtime, the latter produces a per-tag class. We choose the former because we already have hand-organized hooks; we just need types + low-friction request issuance.
- **Don't expose the raw `api` outside `frontend/src/lib`.** Every feature folder imports the hooks, not the client. This keeps cross-cutting concerns (auth, error, retries) centralized.
- **Cursor pagination ergonomics**: `useInfiniteQuery` with `getNextPageParam: (last) => last.pageInfo.nextCursor`. Wrap once and reuse.
- **Avoid `enabled: !!user`**: instead, the `(app)` layout already gates rendering on session; hooks can assume a session exists.
- **Server components fetching**: for pages that prefetch on the server, use `api.GET` directly inside the RSC; pass the result into a client component via props, OR hydrate the QueryClient with `dehydrate`. Both patterns documented with one example each.
- **CI codegen drift**: the workflow runs `pnpm codegen:api && git diff --exit-code packages/types/src/api/`. PR fails if regenerating produces differences.

## Success criteria (verification commands)

```bash
# Regenerate
pnpm codegen:api
git status                # should show no diff if backend hasn't changed

# Typecheck
pnpm typecheck

# Manual: settings page edit should still work, dashboard data loads
pnpm dev
# Open http://localhost:3000/dashboard, look for the loading-skeleton → data flow.

# Tests
pnpm --filter frontend test
```

## Anti-goals (do NOT do in this phase)

- Do not build feature pages. Phases 14–17.
- Do not implement offline mode / persisted queries. Roadmap.
- Do not add request batching (e.g., GraphQL-style). REST stays REST.

## Trade-offs

- **OpenAPI codegen** ties the FE to NestJS's OpenAPI output. If we add fields in NestJS but forget to expose them in `@ApiProperty`, the FE misses them. We accept this; the CI drift check catches it.
- **`openapi-fetch` typing requires explicit method+path** (`api.GET('/users/me', { params })`). Verbose at the call site but produces airtight types.

## Handoff to next phase

After this phase:
- Every API call goes through a typed client.
- Toasts surface errors with request IDs.
- Job status is unified across polling and socket paths.
- Patterns are documented for every kind of read/mutate the app needs.

Phase 14 picks up here and builds the dashboard + navigation + global command palette + the rich settings UI.
