# Phase 3 — Authentication & RBAC

> Token cost: **large** (~80–120k). Security-critical surface; do not rush.

## Prerequisites
- Phases completed: 0–2.
- Required env vars: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_DAYS`, `ARGON2_*`, `COOKIE_DOMAIN`, `CSRF_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY` (already added in Phase 0/1).
- Required services: Postgres + Redis.

## Context for fresh session

NestJS app from Phase 2 boots, exposes `/api/v1/health`, has Prisma + Redis modules wired. Architecture reference: [`plan/01-architecture.md`](./01-architecture.md), §8 (auth architecture), §3 (API design — error envelope), §12 (security baseline). Legacy auth behavior (what the new system must match for cutover): [`plan/00-analysis.md`](./00-analysis.md) §7.

This phase implements the full auth surface:
- Email/password register + login (Argon2id; password strength validator matches legacy).
- JWT access (15 min) + refresh (30 d) with rotation + reuse detection.
- Google OAuth (login flow only; calendar grant is a separate `UserIntegration` flow, Phase 4+).
- Phone verification (SMS via Eskiz) — code generation, send, verify, link.
- `JwtAuthGuard`, `RolesGuard`, `@Public()`, `@Roles()`, `@CurrentUser()` decorators.
- CSRF middleware applied to cookie-authenticated routes only.
- Session model in Redis (architecture §8 layout).
- Rate limits via Phase 2's `auth` throttler bucket.

## Goal
A complete auth module that mounts under `/api/v1/auth/*`, persists users via Prisma, sessions in Redis, and emits the access/refresh-token pair on success. End-to-end tests cover: register → login → refresh → access protected route → revoke → access denied. The same module exposes `GET /api/v1/auth/me`, returning the canonical user shape consumed by the frontend in Phase 4.

## Deliverables (checklist)

### Module skeleton
- [ ] [`backend/src/modules/auth/auth.module.ts`](../backend/src/modules/auth/auth.module.ts) — imports `JwtModule.registerAsync` (per-secret), `PassportModule.register({ defaultStrategy: 'jwt' })`, `PrismaModule`, `RedisModule`.
- [ ] [`backend/src/modules/auth/auth.controller.ts`](../backend/src/modules/auth/auth.controller.ts) — routes:
  - `POST /register` (public, throttled `auth`)
  - `POST /login` (public, throttled `auth`)
  - `POST /refresh` (public, cookie + CSRF, throttled `auth`)
  - `POST /logout` (authenticated; revokes the current session)
  - `POST /logout/all` (authenticated; revokes every session for the user)
  - `GET /me` (authenticated)
  - `POST /password/forgot` (public, throttled `auth`)
  - `POST /password/reset` (public)
  - `POST /password/change` (authenticated, requires current password)
  - `POST /phone/send-code` (authenticated; rate-limited per user)
  - `POST /phone/verify` (authenticated)
  - `GET /google/url` (public; returns `{authUrl, state}`)
  - `GET /google/callback` (public; sets cookies, 302 to `FRONTEND_PUBLIC_URL/auth/callback`)
  - `POST /socket-token` (authenticated; mints 60s WS token, Phase 9 uses it)
  - `POST /mobile/login` (public, throttled `auth`; body `{email, password}` OR `{googleIdToken}`; returns `{accessToken, refreshToken, expiresIn, user}` — no cookies set)
  - `POST /mobile/refresh` (public, throttled `auth`; body `{refreshToken}`; returns rotated tokens in body)
  - `POST /mobile/logout` (public, throttled `auth`; body `{refreshToken}`; revokes session; returns 204)
- [ ] [`backend/src/modules/auth/auth.service.ts`](../backend/src/modules/auth/auth.service.ts) — orchestration; never read directly by controllers other than via its public methods.
- [ ] [`backend/src/modules/auth/repositories/`](../backend/src/modules/auth/repositories/) — `user.repository.ts`, `session.repository.ts`, `refresh-token.repository.ts`. The only files that touch Prisma directly.

### Strategies
- [ ] [`backend/src/modules/auth/strategies/local.strategy.ts`](../backend/src/modules/auth/strategies/local.strategy.ts) — Passport `local` strategy: validates email+password via `auth.service.validateUserCredentials`. Used by `POST /login`.
- [ ] [`backend/src/modules/auth/strategies/jwt.strategy.ts`](../backend/src/modules/auth/strategies/jwt.strategy.ts) — Passport `jwt` strategy: extracts bearer, verifies signature + expiry + issuer + audience, looks up `Session` in Redis to confirm not revoked. Populates `req.user` with `{ userId, role, sessionId, email }`. **If the token has an `impersonator` claim**, additionally validates the `ImpersonationSession` row is still active and not expired; populates `req.user.impersonator: <adminId>` and `req.user.impersonationSessionId`. Logging interceptor reads these and tags every log line.
- [ ] [`backend/src/modules/auth/strategies/jwt-refresh.strategy.ts`](../backend/src/modules/auth/strategies/jwt-refresh.strategy.ts) — reads refresh cookie + CSRF header, looks up by `tokenHash`, verifies family not revoked, performs **rotation** (mint new token, revoke old, link via `replacedById`). On reuse detection (token submitted twice), revoke the entire family and force logout.
- [ ] [`backend/src/modules/auth/strategies/google.strategy.ts`](../backend/src/modules/auth/strategies/google.strategy.ts) — `passport-google-oauth20`; scopes: `openid email profile`. On `validate`, look up or create the user (`authProvider: GOOGLE`), link existing local accounts by email **only** if `emailVerifiedAt` is set on the existing user, otherwise reject with `EMAIL_CONFLICT`.

### Guards & decorators
- [ ] [`backend/src/common/guards/jwt-auth.guard.ts`](../backend/src/common/guards/jwt-auth.guard.ts) — extends `AuthGuard('jwt')`; consults `@Public()` reflection metadata to skip auth.
- [ ] [`backend/src/common/guards/roles.guard.ts`](../backend/src/common/guards/roles.guard.ts) — reads `@Roles(Role.ADMIN, ...)` metadata, returns 403 with `FORBIDDEN` code on mismatch. Used for *application* roles (TEACHER vs STUDENT). Admin routes use `PermissionGuard` instead.
- [ ] [`backend/src/common/guards/permission.guard.ts`](../backend/src/common/guards/permission.guard.ts) — reads `@RequirePermission('users:suspend')` metadata, resolves the current user's effective permission set (role's bundle from `RolePermission` UNION any non-expired `AdminGrant`), 403s with `FORBIDDEN` and `requiredPermission` in the error details on mismatch. `SUPERADMIN` short-circuits to allow. Caches the per-role permission bundle in memory (TTL 60s) — Phase 11b's role-change endpoint emits a Redis pub-sub message to invalidate.
- [ ] [`backend/src/common/guards/deny-during-impersonation.guard.ts`](../backend/src/common/guards/deny-during-impersonation.guard.ts) — reads `@DenyDuringImpersonation()` metadata, rejects with 403 `IMPERSONATION_DENIED` if `req.user.impersonator` is set. Applied to destructive user-side endpoints (password change, account delete, integration disconnect).
- [ ] [`backend/src/common/decorators/public.decorator.ts`](../backend/src/common/decorators/public.decorator.ts), [`current-user.decorator.ts`](../backend/src/common/decorators/current-user.decorator.ts), [`roles.decorator.ts`](../backend/src/common/decorators/roles.decorator.ts), [`require-permission.decorator.ts`](../backend/src/common/decorators/require-permission.decorator.ts), [`deny-during-impersonation.decorator.ts`](../backend/src/common/decorators/deny-during-impersonation.decorator.ts) — implementations.
- [ ] Register `JwtAuthGuard` as a global guard in `app.module.ts` providers (`{ provide: APP_GUARD, useClass: JwtAuthGuard }`). The default is now authenticated; controllers opt out per-route with `@Public()`. Same pattern for `PermissionGuard` and `DenyDuringImpersonationGuard` — they evaluate metadata and no-op when none is present.

### CSRF
- [ ] [`backend/src/common/middleware/csrf.middleware.ts`](../backend/src/common/middleware/csrf.middleware.ts) — double-submit token: cookie `ta_csrf` (not httpOnly) + header `x-csrf-token` on state-changing requests authenticated by cookie. Bearer-only requests are exempt by design. Applied to `/auth/refresh` and any future cookie-auth route.

### Password hashing
- [ ] [`backend/src/modules/auth/utils/password.ts`](../backend/src/modules/auth/utils/password.ts) — uses `argon2` package. `hash(plain)` and `verify(hash, plain)`. Parameters from `ARGON2_*` env. Includes pepper option (optional, off by default; documented for future hardening).
- [ ] [`backend/src/modules/auth/utils/password-strength.ts`](../backend/src/modules/auth/utils/password-strength.ts) — Zod refinement. Rules **identical to legacy** ([backend/routers/auth.py:60-90](../backend/routers/auth.py)):
  - ≥ 12 chars
  - ≥ 1 lower
  - ≥ 1 upper
  - ≥ 1 digit
  - ≥ 1 special
  - Not in a small blocklist of obvious passwords.

### Schemas
- [ ] [`packages/zod-schemas/src/auth.ts`](../packages/zod-schemas/src/auth.ts) — `registerSchema`, `loginSchema`, `refreshSchema`, `passwordResetRequestSchema`, `passwordResetSchema`, `passwordChangeSchema`, `phoneSendCodeSchema`, `phoneVerifySchema`. Each schema imports `passwordRule` from `./common/password`.

### Sessions & refresh tokens
- [ ] [`backend/src/modules/auth/services/session.service.ts`](../backend/src/modules/auth/services/session.service.ts) — `create({userId, userAgent, ip})`, `touch(sessionId)`, `revoke(sessionId)`, `revokeAllForUser(userId)`. Writes Redis (`sess:<id>` with 30 d sliding TTL) AND a Prisma `Session` row (audit). Uses ULID for sessionId.
- [ ] [`backend/src/modules/auth/services/refresh-token.service.ts`](../backend/src/modules/auth/services/refresh-token.service.ts) — `issue({userId, sessionId, family?})`, `rotate(presentedToken)`, `revoke(token)`, `revokeFamily(family)`. Tokens are 256-bit random base64url; stored as SHA-256 in DB and Redis (`refresh:<sha256>`). The cookie carries the raw token; we never store raw.

### Phone verification
- [ ] [`backend/src/modules/auth/services/phone-verification.service.ts`](../backend/src/modules/auth/services/phone-verification.service.ts) — generates 6-digit code, bcrypt-hashes, stores in `PhoneVerification` with 5-min TTL, sends via SMS gateway client (stubbed to a logger in dev; Eskiz adapter added in Phase 11/notifications). Max 5 attempts. Throttle per phone number via Redis.

### Google OAuth flow
- [ ] [`backend/src/modules/auth/services/google.service.ts`](../backend/src/modules/auth/services/google.service.ts) — `getAuthUrl({state})`, `handleCallback({code, state})` → returns `{user, accessToken, refreshToken, isNewUser}`. State stored briefly in Redis with 10 min TTL, validated on callback. Also exposes `verifyIdToken(idToken)` for the mobile flow: verifies a Google ID-token directly against Google JWKS, returns the same `{user, accessToken, refreshToken, isNewUser}` shape with no redirect involved.
- [ ] `GET /api/v1/auth/google/callback` sets cookies and 302-redirects to `${FRONTEND_PUBLIC_URL}/auth/callback?status=ok` (or `?status=error&code=...`). The frontend (Phase 4) reads the result.

### Mobile auth (body-based, no cookies)
- [ ] [`backend/src/modules/auth/services/mobile-auth.service.ts`](../backend/src/modules/auth/services/mobile-auth.service.ts) — orchestrates the body-based flow. Shares **every underlying service** with the web flow: same `auth.service.validateUserCredentials`, same `refresh-token.service.issue/rotate`, same `session.service.create/revoke`, same `google.service.verifyIdToken`. Differs only in (a) accepts refresh token from request body instead of cookie, (b) returns rotated tokens in response body instead of setting cookies, (c) never touches CSRF.
- [ ] [`backend/src/modules/auth/controllers/mobile-auth.controller.ts`](../backend/src/modules/auth/controllers/mobile-auth.controller.ts) — routes `POST /mobile/login`, `POST /mobile/refresh`, `POST /mobile/logout`. All public, all throttled under the `auth` bucket. Requires `X-Client: mobile` header — reject with `400 CLIENT_HEADER_REQUIRED` if absent. The header is used for telemetry and to prevent web clients from drifting onto the mobile path.
- [ ] [`backend/src/modules/auth/guards/mobile-client.guard.ts`](../backend/src/modules/auth/guards/mobile-client.guard.ts) — reads `X-Client`, asserts `=== 'mobile'`. Applied at the controller level via `@UseGuards(MobileClientGuard)`.
- [ ] CSRF middleware **must not** apply to `/api/v1/auth/mobile/*` — these routes have no cookie credentials. Configure the CSRF middleware path matcher accordingly.
- [ ] Reuse detection on mobile is identical: replaying an already-rotated refresh token revokes the family and returns `401 REFRESH_TOKEN_REUSED`. Mobile clients must handle this by forcing the user to log in again.

### Cookie strategy
- [ ] Access token: returned in JSON response body (used by SDK consumers); also set in cookie `ta_access` (httpOnly, Secure in prod, SameSite=Lax) so that older SPA flows can read via cookie if needed. The frontend in Phase 4 uses the JSON body, the cookie is belt-and-braces.
- [ ] Refresh token: cookie `ta_refresh` (httpOnly, Secure in prod, SameSite=Lax, Path=`/api/v1/auth`). Never returned in JSON.
- [ ] CSRF: cookie `ta_csrf` (not httpOnly, SameSite=Lax). Frontend reads and echoes in `x-csrf-token` on refresh.

### Impersonation token plumbing (admin uses it in Phase 11b)
- [ ] `JwtStrategy` recognizes the optional `impersonator` claim and validates the linked `ImpersonationSession` row exists and `expiresAt > now`. If not, rejects with `IMPERSONATION_EXPIRED`.
- [ ] `auth.service.ts` exposes `issueImpersonationToken({adminId, targetUserId, impSessionId, ttlSeconds})` — same signing path as a normal access token, with the extra claims. Phase 11b's admin module is the only caller.
- [ ] A request-scoped helper `getImpersonationContext(req)` returns `{ impersonator, impSessionId } | null` for use in the audit interceptor.

### Tests
- [ ] [`backend/test/auth/register.e2e-spec.ts`](../backend/test/auth/register.e2e-spec.ts) — register valid + 4 invalid cases (weak password, malformed email, duplicate, missing fields).
- [ ] [`backend/test/auth/login.e2e-spec.ts`](../backend/test/auth/login.e2e-spec.ts) — login success, bad password, unknown email, suspended account.
- [ ] [`backend/test/auth/refresh.e2e-spec.ts`](../backend/test/auth/refresh.e2e-spec.ts) — rotation works, **reuse detection** revokes family, missing CSRF rejected.
- [ ] [`backend/test/auth/logout.e2e-spec.ts`](../backend/test/auth/logout.e2e-spec.ts) — logout invalidates current session; access token then rejected.
- [ ] [`backend/test/auth/me.e2e-spec.ts`](../backend/test/auth/me.e2e-spec.ts) — `/me` returns sanitized user; without auth returns 401 with `UNAUTHORIZED` code.
- [ ] [`backend/test/auth/rbac.e2e-spec.ts`](../backend/test/auth/rbac.e2e-spec.ts) — temporary test controller marked `@Roles(Role.ADMIN)`: non-admin gets 403 with `FORBIDDEN`, admin gets 200.
- [ ] [`backend/test/auth/permissions.e2e-spec.ts`](../backend/test/auth/permissions.e2e-spec.ts) — temporary test controller marked `@RequirePermission('users:suspend')`: a SUPPORT user (has the perm) gets 200; a PRODUCT_VIEWER (doesn't) gets 403 with `requiredPermission` in details; a SUPERADMIN gets 200 (bypass). Time-limited grant test: grant `users:suspend` to PRODUCT_VIEWER for 5 minutes → access works; after `expiresAt` → 403.
- [ ] [`backend/test/auth/google.e2e-spec.ts`](../backend/test/auth/google.e2e-spec.ts) — mocks the Google JWKS / token endpoint. New-user creation, existing-user link (with verified email), email-conflict rejection.
- [ ] [`backend/test/auth/mobile-login.e2e-spec.ts`](../backend/test/auth/mobile-login.e2e-spec.ts) — `POST /mobile/login` returns tokens in body, sets NO cookies. Missing `X-Client: mobile` → 400. Valid email/password → 200 with `{accessToken, refreshToken, expiresIn, user}`. Valid `googleIdToken` (mocked) → 200 with same shape.
- [ ] [`backend/test/auth/mobile-refresh.e2e-spec.ts`](../backend/test/auth/mobile-refresh.e2e-spec.ts) — body-based refresh works; rotation issues new tokens in body; **reuse detection revokes family** on replay with `401 REFRESH_TOKEN_REUSED`; cross-flow attack rejected (refresh token from web cookie cannot be used in mobile body, and vice versa — both work cryptographically because the model is shared, but the `X-Client` discipline prevents accidental cross-channel use; document this clearly).

### Documentation
- [ ] [`backend/src/modules/auth/README.md`](../backend/src/modules/auth/README.md) — diagrams of the login flow, the refresh-rotation flow, the Google OAuth flow. Threat model section: what an attacker can/can't do with each token.

## Implementation guidance

- **Refresh rotation** is the highest-leverage security control here. The reuse-detection branch must be tested *before* you ship. Test it by stealing the refresh cookie value, completing one legitimate refresh, then attempting a second refresh with the original cookie — assert `401` with code `REFRESH_TOKEN_REUSED` and assert that the legitimate session is also revoked.
- **Argon2 parameters**: defaults in `.env.example` (`m=64 MiB, t=3, p=4`) target ~250 ms/hash on a modern CPU. Profile on Fly's shared-cpu-2x and bump if it's faster than 100 ms.
- **Session lookup on every request**: yes, every JWT-authenticated request hits Redis for `sess:<id>`. Cost: ~1ms. Benefit: server-side revocation works. This is the right trade.
- **`@Public()` discipline**: every controller route is authenticated by default. Document `@Public()` use cases in PRs; CI grep for `@Public()` produces an inventory.
- **Do not store the access token in a Service**: it lives in the request, period. No global `currentUser` singletons.
- **Cookies for SDK-friendliness**: yes, we ship a duplicate access-token cookie. Some teachers use the app from a web-only environment with strict CSP that won't allow `localStorage`. The cookie is httpOnly so XSS can't read it, and the JWT itself is short-lived.
- **OAuth state parameter**: must be one-time-use. Store in Redis with 10 min TTL, `DEL` on consumption. This blocks CSRF on the OAuth callback.
- **Email verification**: skip for v1 (legacy didn't enforce it either). Architecture leaves `emailVerifiedAt` on `User` for the day we add it.

## Success criteria (verification commands)

```bash
docker compose -f infrastructure/docker-compose.yml up -d
pnpm --filter backend dev &
sleep 3

# Register
curl -s -X POST http://localhost:3001/api/v1/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"t@example.com","password":"GoodPass!2345","fullName":"Test"}' | jq

# Login → token in body, refresh cookie set
curl -s -c cookies.txt -X POST http://localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"t@example.com","password":"GoodPass!2345"}' | jq

# /me
ACCESS=$(jq -r .accessToken < /tmp/login.json)
curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/auth/me | jq

# Refresh
CSRF=$(grep ta_csrf cookies.txt | awk '{print $7}')
curl -s -b cookies.txt -c cookies.txt -X POST http://localhost:3001/api/v1/auth/refresh \
  -H "x-csrf-token: $CSRF" | jq

# Logout
curl -s -b cookies.txt -X POST http://localhost:3001/api/v1/auth/logout \
  -H "Authorization: Bearer $ACCESS"

# Replay refresh — must fail with REFRESH_TOKEN_REVOKED
curl -s -b cookies.txt -X POST http://localhost:3001/api/v1/auth/refresh \
  -H "x-csrf-token: $CSRF" | jq

# Tests
pnpm --filter backend test
# Expected: register + login + refresh + reuse-detection + logout + rbac all pass.

# Rate-limit smoke
for i in {1..15}; do curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3001/api/v1/auth/login -d '{}' -H 'content-type: application/json'; done
# Expected: 10× 400 (bad input), then 5× 429.
```

## Anti-goals (do NOT do in this phase)

- Do not implement password reset email sending. Phase 11 (notifications) integrates Resend; this phase stubs `notifications.email.sendPasswordReset` to a logger.
- Do not implement Google Calendar OAuth. That is a separate `UserIntegration` flow handled in Phase 9-ish (Calendar feature).
- Do not implement TOTP / 2FA. Roadmap; not v1.
- Do not let the frontend call `/auth/google/callback` directly via XHR. It's a 302-redirect endpoint by design.
- Do not store the raw refresh token anywhere except the cookie. DB/Redis store SHA-256 only.
- Do not enable email verification gating. We leave the column but do not enforce it yet.

## Trade-offs

- **Cookie + bearer dual delivery of access token**: more surface area, but covers both browser-tab survival and SDK-style consumers. The cookie is purely additive; the FE in Phase 4 uses the bearer.
- **Argon2 instead of bcrypt**: legacy used bcrypt. We migrate forward; Phase 23 (data migration) handles re-hashing on first login: read the user's `passwordHash`, if prefix is `$2b$` (bcrypt) verify with bcrypt, then re-hash with Argon2.
- **Refresh rotation cost**: every refresh writes 2 DB rows and 1 Redis key. At our peak (~1k concurrent), this is negligible. If it becomes hot, move the audit row to a daily-rolled append-only log.
- **Two auth delivery surfaces (web cookie + mobile body)**: more code, more tests. We accept this because (a) Flutter and future SDK consumers cannot use HttpOnly cookies cleanly, (b) the underlying crypto/token model is shared so there's no security divergence, (c) the alternative (forcing mobile through a WebView to handle cookies) is a worse user experience and harder to secure. The duplication is in delivery (controller + DTO), not in security primitives.

## Handoff to next phase

After this phase:
- `/api/v1/auth/*` is complete.
- A test user can register, login, hit a protected route, refresh, logout, and be unable to replay any token.
- Google OAuth login works end-to-end with a real Google client (verified manually) AND in tests against a mocked Google JWKS.
- The global guard means every future controller is authenticated by default.
- `JwtStrategy` populates `req.user = { userId, role, sessionId, email }` — the shape every later service consumes.

Phase 4 picks up here and builds the user/profile/settings API, then wires Auth.js v5 on the Next.js side to consume the backend's `/auth/*` routes.
