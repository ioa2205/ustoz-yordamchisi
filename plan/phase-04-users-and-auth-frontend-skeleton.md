# Phase 4 — User/Profile API + Frontend Auth Skeleton

> Token cost: **medium** (~50–70k). The backend half is small; the frontend half drops in the Next.js app skeleton just enough to call `/auth/*`.

## Prerequisites
- Phases completed: 0–3.
- Required env vars: from Phases 0–3 + `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_API_BASE_URL`.
- Required services: Postgres + Redis + backend running.

## Context for fresh session

Backend has working `/auth/*` and a global `JwtAuthGuard` (Phase 3). There is no `frontend/` app yet; only a stubbed `package.json` from Phase 0. Architecture reference: §3 (API), §8 (auth), §9 (frontend data layer).

This phase is split: backend adds the user/profile/preferences/integrations module so the frontend has something real to read; frontend stands up Next.js 15, wires Auth.js v5 to consume the backend, and ships exactly one page (`/dashboard`) gated behind login. Everything else on the frontend remains placeholder for Phases 12+.

## Goal
- Backend: `GET /api/v1/users/me/profile`, `PATCH /api/v1/users/me/profile`, `GET/PATCH /api/v1/users/me/preferences`, `GET /api/v1/users/me/integrations` (read-only list of connected providers). All authenticated.
- Frontend: a Next.js 15 app boots on `:3000`. Login + register pages call the backend. Auth.js v5 stores the bearer token in the session. A `(app)/dashboard` page renders `Hello, ${user.fullName}` and a logout button. A `(marketing)` placeholder index page renders a "Coming soon" message.

## Deliverables (checklist)

### Backend: users module
- [ ] [`backend/src/modules/users/users.module.ts`](../backend/src/modules/users/users.module.ts), [`users.controller.ts`](../backend/src/modules/users/users.controller.ts), [`users.service.ts`](../backend/src/modules/users/users.service.ts), [`users.repository.ts`](../backend/src/modules/users/users.repository.ts).
- [ ] Endpoints:
  - `GET /users/me` (alias for `/auth/me`; same payload).
  - `GET /users/me/profile`
  - `PATCH /users/me/profile` (Zod schema: `fullName?`, `avatarUrl?`, `bio?`, `subject?`, `schoolName?`, `experienceYears?`, `uiLocale?`, `theme?`, `accentColor?`)
  - `PATCH /users/me/profile/complete-onboarding` (sets `onboardingCompletedAt: now()`)
  - `GET /users/me/preferences`
  - `PATCH /users/me/preferences` (Zod schema for `emailNotifications` / `pushNotifications` / `classScribeConsent`)
  - `GET /users/me/integrations` (returns provider list — never decrypts tokens for the wire)
  - `DELETE /users/me` (soft-delete; sets `deletedAt`, revokes all sessions). Idempotent.
- [ ] Strict pagination not needed yet (no list endpoints).
- [ ] Tests: profile read/write, onboarding flag flip, soft-delete behavior (subsequent `/me` returns 401, since session revocation also fires).

### Backend: zod schemas
- [ ] [`packages/zod-schemas/src/users.ts`](../packages/zod-schemas/src/users.ts) — exports `updateProfileSchema`, `updatePreferencesSchema`, `profileResponseSchema`. Frontend imports the same schemas for forms.

### Frontend scaffold
- [ ] [`frontend/package.json`](../frontend/package.json) — deps:
  - `next@^15`, `react@^19`, `react-dom@^19`, `typescript`, `tailwindcss@^4`, `postcss`, `autoprefixer`
  - `next-auth@^5` (Auth.js v5 beta — pin the stable version available at session time)
  - `@tanstack/react-query@^5`, `@tanstack/react-query-devtools`
  - `zustand@^5`
  - `next-intl@^3`
  - `lucide-react`
  - `@app/types`, `@app/zod-schemas`, `@app/ui`, `@app/observability` via `workspace:*`
  - Scripts: `dev` → `next dev -p 3000`, `build` → `next build`, `start` → `next start -p 3000`, `lint`, `typecheck`.
- [ ] [`frontend/next.config.ts`](../frontend/next.config.ts) — `transpilePackages: ['@app/ui', '@app/types', '@app/zod-schemas', '@app/observability']`. Output: `standalone` for Dockerfile compatibility (Phase 22).
- [ ] [`frontend/tsconfig.json`](../frontend/tsconfig.json) — extends `@app/config/tsconfig/nextjs.json`. Paths alias `@/*` → `./src/*`.
- [ ] [`frontend/tailwind.config.ts`](../frontend/tailwind.config.ts) — extends the `@app/config/tailwind` preset. Content paths cover `./src/**` and `../packages/ui/**`.
- [ ] [`frontend/src/styles/globals.css`](../frontend/src/styles/globals.css) — Tailwind 4 `@import "tailwindcss"` + `@theme` block consumed from the preset.
- [ ] [`frontend/src/app/layout.tsx`](../frontend/src/app/layout.tsx) — root layout: HTML shell, fonts, body, `<Providers>`.
- [ ] [`frontend/src/app/providers.tsx`](../frontend/src/app/providers.tsx) — `'use client'`, wraps `<SessionProvider>` (Auth.js), `<QueryClientProvider>` (TanStack Query with default options from architecture §9), `<NextIntlClientProvider>` (Phase 12 swaps the messages; this phase ships English only).

### Auth.js v5 wiring
- [ ] [`frontend/src/lib/auth.ts`](../frontend/src/lib/auth.ts) — `export const { auth, handlers, signIn, signOut } = NextAuth({ … })`. Providers:
  - `Credentials({ authorize: async (input) => callBackend('POST', '/auth/login', input) → returns the user + access + refresh tokens })` — backend gives us the bearer; we store it in the JWT session.
  - `Google({ clientId, clientSecret })` is **not** added here. Reason: we want a single sign-on flow that ends at our backend (so we control session creation, RBAC, refresh rotation). The frontend instead links out to `GET /auth/google/url`, the backend handles the OAuth dance, and the callback redirects to `/auth/callback` with cookies set. The frontend reads the resulting session via `/auth/me`.
- [ ] [`frontend/src/app/api/auth/[...nextauth]/route.ts`](../frontend/src/app/api/auth/[...nextauth]/route.ts) — `export const { GET, POST } = handlers;`
- [ ] Auth.js JWT callback adds `accessToken`, `refreshExpires`, `userId`, `role` to the JWT. Session callback exposes them. The bearer is **stored only in the encrypted JWT cookie**, not localStorage, not session storage.
- [ ] `auth()` (server-side) is used by every protected layout/page.

### API client
- [ ] [`frontend/src/lib/api/fetcher.ts`](../frontend/src/lib/api/fetcher.ts) — typed wrapper around `fetch`. Reads `accessToken` from the Auth.js session (server) or from a `useSession()` hook (client). Attaches `Authorization: Bearer …`. Normalizes errors into a typed `ApiError` (matches backend envelope §3). Handles 401 by attempting refresh once (via `POST /auth/refresh` with the refresh cookie); if refresh fails, calls `signOut({ redirect: false })` and surfaces the error.
- [ ] [`frontend/src/lib/api/users.ts`](../frontend/src/lib/api/users.ts) — `getMyProfile()`, `updateMyProfile(input)`, `getMyPreferences()`, etc., typed against `@app/zod-schemas/users`.
- [ ] The OpenAPI-generated client (Phase 13) replaces these hand-written wrappers; for now they are temporary.

### Pages
- [ ] [`frontend/src/app/(marketing)/page.tsx`](../frontend/src/app/(marketing)/page.tsx) — server component, "Ustoz Yordamchisi — coming soon" placeholder. Links to `/login` and `/register`.
- [ ] [`frontend/src/app/(auth)/login/page.tsx`](../frontend/src/app/(auth)/login/page.tsx) — client form: email + password; `signIn('credentials', …)`. Show backend validation errors inline.
- [ ] [`frontend/src/app/(auth)/register/page.tsx`](../frontend/src/app/(auth)/register/page.tsx) — calls backend `/auth/register` directly via fetcher; on success, redirects to `/login` (Phase 12 changes this to auto-login).
- [ ] [`frontend/src/app/(auth)/auth/callback/page.tsx`](../frontend/src/app/(auth)/auth/callback/page.tsx) — handles Google OAuth return: reads `?status=` and either calls `signIn('google-callback', ...)` (a custom provider that adopts the cookies set by the backend) or shows the error.
- [ ] [`frontend/src/app/(app)/dashboard/page.tsx`](../frontend/src/app/(app)/dashboard/page.tsx) — server component, calls `auth()`, redirects to `/login` if no session, otherwise renders `Hello, ${session.user.fullName}` + a `<LogoutButton>` client component.
- [ ] [`frontend/src/app/(app)/layout.tsx`](../frontend/src/app/(app)/layout.tsx) — server layout that calls `auth()` once and 302s to `/login` on absence. All protected pages live under `(app)`.
- [ ] [`frontend/src/middleware.ts`](../frontend/src/middleware.ts) — Auth.js middleware exporting `auth` matcher, scoped to `/dashboard/:path*`. Defense-in-depth alongside the layout check.

### Tests
- [ ] [`frontend/test/auth.e2e.ts`](../frontend/test/auth.e2e.ts) — Playwright smoke test: register → login → see dashboard greeting → logout → /dashboard redirects to /login. Skipped in CI for this phase if Playwright not yet installed; otherwise runs.
- [ ] Backend Supertest covers everything mentioned above.

## Implementation guidance

- **Auth.js v5 is in active beta** at the time of writing. Pin a known-good version; do not float on `beta`. Read the release notes for any breaking change between minor versions.
- **Server vs client components**: pages that need the session use `auth()` (server). Forms use `useSession()` and `signIn/signOut` (client). Don't mix the two in one file.
- **The Credentials provider** in Auth.js is a controversial choice (it disables the built-in session security some teams care about). We use it because we *want* our backend to issue tokens, and the JWT in the cookie is just a vehicle. This is the documented escape-hatch pattern for "I have my own auth server."
- **Refresh handling**: Auth.js calls our `jwt` callback on every server request. When `accessTokenExpires < Date.now() + 60_000`, we proactively `POST /auth/refresh` from inside the callback and update the JWT in place. If refresh fails, set `error: 'RefreshFailed'` on the JWT and let `auth()` callers detect it.
- **CSRF for refresh**: the refresh endpoint expects `x-csrf-token` from the cookie. The Auth.js callback must read the cookie via `cookies()` (from `next/headers`) and forward it. This is the one place where the frontend touches the CSRF cookie value directly.
- **Don't bring shadcn yet**. Phase 12 owns the design system. Pages in this phase are unstyled HTML — that's intentional. Add the smallest possible Tailwind classes for legibility.

## Success criteria (verification commands)

```bash
# Backend up (from previous phases)
pnpm --filter backend dev &
sleep 3

# Frontend up
pnpm --filter frontend dev &
sleep 5

# Backend user endpoints
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -H 'content-type: application/json' -d '{"email":"t@example.com","password":"GoodPass!2345"}' | jq -r .accessToken)
curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/users/me/profile | jq
curl -s -X PATCH -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"subject":"Math","schoolName":"Lyceum #1"}' http://localhost:3001/api/v1/users/me/profile | jq

# Frontend e2e (manual)
open http://localhost:3000/login
# Login with t@example.com / GoodPass!2345
# Expect redirect to /dashboard, "Hello, Test"
# Click logout, expect redirect to /login.

# Frontend tests
pnpm --filter frontend test
pnpm --filter backend test

# Type + lint
pnpm typecheck
pnpm lint
```

## Anti-goals (do NOT do in this phase)

- Do not implement the full sidebar / shell layout. Phase 12 owns it.
- Do not implement the design system. Phase 12.
- Do not import shadcn components. Phase 12.
- Do not wire feature pages (lesson-copilot, gradebook, etc.). Phases 14+.
- Do not implement password-reset email links. Phase 11 (notifications).
- Do not generate OpenAPI client. Phase 13.

## Trade-offs

- **Hand-written API client** in this phase is throwaway; Phase 13 replaces it with the OpenAPI-typed client. The duplication is intentional — it lets us decouple Auth from OpenAPI tooling and ship the frontend skeleton sooner.
- **Auth.js Credentials provider** + our own backend is unconventional. The alternative — Auth.js with a database adapter and no separate backend — would have left us with two auth systems (Auth.js for web, something else for mobile). The chosen pattern keeps a single auth source of truth on the backend.

## Handoff to next phase

After this phase:
- The frontend can authenticate against the backend end-to-end.
- The backend exposes user/profile/preferences/integrations endpoints.
- A round-trip "edit profile" flow works manually.

Phase 5 picks up here and stands up the Python FastAPI AI microservice, wires the NestJS `ai-gateway` module to call it, and proves a basic `POST /ai/lesson-plan` works end-to-end with cost tracking persisted to `AiUsageEvent`.
