# Phase 21 — Security Hardening (Helmet, CORS, CSRF, rate limits, audits)

> Token cost: **medium** (~40–60k).

## Prerequisites
- Phases completed: 0–20.

## Context for fresh session

Architecture reference: §12. Phases 2/3 shipped baseline controls (helmet defaults, rate limiter wired, CSRF for cookie routes). This phase tightens the screws, runs a threat model, and addresses every OWASP Top 10 item with a concrete control verified by a test.

## Goal
- A CSP policy that passes Mozilla Observatory ≥ B+.
- All rate limits tuned with real data from Phase 20.
- Dependency audit clean (`pnpm audit --audit-level=high` and `pip-audit`).
- Threat model documented; every OWASP A01–A10 mitigation has a test that fails if the mitigation regresses.
- Secret rotation runbook written.

## Deliverables (checklist)

### Backend hardening
- [ ] CSP in `backend/src/main.ts`:
  ```
  default-src 'self';
  img-src 'self' data: blob: <R2_PUBLIC_BASE_URL>;
  connect-src 'self' wss: <BACKEND_PUBLIC_URL> <AI_SERVICE_URL>;
  frame-ancestors 'none';
  base-uri 'self';
  object-src 'none';
  ```
- [ ] Helmet config: `strictTransportSecurity` with `preload`, `noSniff`, `frameguard: 'deny'`, `permittedCrossDomainPolicies: 'none'`, `referrerPolicy: 'strict-origin-when-cross-origin'`, `crossOriginOpenerPolicy: 'same-origin'`.
- [ ] CORS: env-driven allowlist; never `*`. Vary by `Origin`.
- [ ] Cookies: `Secure` in production (enforced at issuance), `HttpOnly` for `ta_access`/`ta_refresh`, `SameSite=Lax`, `Path` scoped.
- [ ] Throttle tuning (per Phase 2 buckets):
  - `default`: 60/min/IP.
  - `auth`: 10/min/IP (login, register, refresh, password reset).
  - `ai`: 30/min/user.
  - `scribe-audioChunk`: 100/sec/user (socket-side).
- [ ] Webhook signature verification: any webhook endpoint requires HMAC verification before processing. Phase 11's Resend webhook gets `svix-signature` (Resend's library); future Stripe/Click/Payme webhooks follow the same pattern (deferred until those exist).
- [ ] Disable Swagger in production (`SWAGGER_ENABLED=false`); guard behind admin auth only if explicitly enabled.

### Frontend hardening
- [ ] Next.js `headers()` adds: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] CSP for Next.js: nonce-based for inline scripts (next-intl + Next runtime).
- [ ] Subresource integrity for third-party scripts (Plausible).
- [ ] Cookies set by Next.js (e.g., Auth.js session) carry the same Secure/SameSite settings.

### Secrets management
- [ ] [`docs/secrets.md`](../docs/secrets.md) — every secret listed, where stored (Fly secrets / GitHub Actions secrets), rotation cadence, runbook.
- [ ] All deployed env reads come from Fly secrets; no plain-text in code or `.env`.
- [ ] Rotation runbook covers:
  - JWT secrets (rolling; accept old + new for 1 cycle).
  - `AI_INTERNAL_TOKEN` (two-token slot, see Phase 5).
  - `TOKEN_ENCRYPTION_KEY` (multi-key support; new ciphertexts use the new key, decryption tries both during rollover).
  - Database password (Fly Postgres rotate).
  - R2 API keys (rotate via Cloudflare dashboard; update Fly secret).
  - Resend API key.

### Dependency audit
- [ ] CI step: `pnpm audit --audit-level=high` fails on high/critical.
- [ ] AI service: `pip-audit` step in CI.
- [ ] Renovate config ([`.github/renovate.json`](../.github/renovate.json)) — weekly minor/patch, monthly major. Group by ecosystem.

### Input/output validation audit
- [ ] Every controller method has a Zod schema for input. Run a grep audit; fail if any `@Body()` without `ZodValidationPipe`.
- [ ] Every response shape is type-checked (NestJS DTOs OR explicit Zod parse on response, the latter for paranoia at boundaries).

### File-upload security
- [ ] R2 signed URLs encode `Content-Length` and `Content-Type` conditions. After upload, `headObject` verifies size + content-type match the request. Mismatch deletes the object.
- [ ] Server-side validation of magic bytes for image uploads — reject if content doesn't match declared MIME.

### Threat model
- [ ] [`docs/threat-model.md`](../docs/threat-model.md) — STRIDE pass per module. Sections per major flow:
  - User registration/login (S, T, I).
  - AI generation (D, denial-of-wallet).
  - ClassScribe (I — audio leakage; R — repudiation if consent records lost).
  - Admin actions (E).
  - Webhooks (T).
- [ ] Each row: threat → mitigation → test → owner.

### OWASP coverage tests
- [ ] [`backend/test/security/owasp.spec.ts`](../backend/test/security/owasp.spec.ts) — one test per OWASP category, each regressing the mitigation:
  - A01: user B can't read user A's classroom.
  - A02: stored OAuth tokens are not plaintext in DB (`Bytes` column, not `String`).
  - A03: SQL injection attempt against `q=` parameter is parameterized.
  - A05: helmet headers present on every response.
  - A07: refresh token reuse triggers family revocation.
  - A08: pinned Docker image SHA matches a known good (lockfile check).
  - A09: 5xx errors include `requestId` in response; Sentry captures.
  - A10: SSRF — attempted via lesson plan "import from URL" (if exists) blocked by allowlist (we don't import from URL in v1, but the helper exists; verify guard).

### Penetration test prep
- [ ] If budget allows, schedule a third-party pen test before public launch. Out of plan scope; document in launch checklist.

## Implementation guidance

- **CSP is iterative**. Ship report-only first (`Content-Security-Policy-Report-Only`), tail Sentry for violations, then promote to enforced.
- **Don't fall into the rate-limit trap**: too-tight limits hurt UX worse than the attack. Tune from observed p99 traffic in Phase 20 metrics, not from gut feel.
- **Helmet defaults are good but conservative**; verify each turn-on for the frontend's needs (Next.js images, fonts, etc.).
- **`TOKEN_ENCRYPTION_KEY` rotation**: keep a `keys` array; the active key encrypts; decryption tries each key in order. The migration script re-encrypts under the new key as a background job.

## Success criteria (verification commands)

```bash
# Mozilla observatory
curl -s "https://http-observatory.security.mozilla.org/api/v1/analyze?host=staging.ustoz-yordamchisi.uz&hidden=true" -X POST
# Score grade ≥ B+.

# Dependency audit
pnpm audit --audit-level=high
cd ai-service && pip-audit && cd ..

# OWASP suite
pnpm --filter backend test test/security/owasp.spec.ts
# All pass.

# CSP report-only mode in staging — check Sentry for unexpected violations after 24h.
```

## Anti-goals
- Do not implement WAF rules (Cloudflare does it).
- Do not implement 2FA in v1. Plan it.

## Handoff to next phase
Security gates green. Phase 22 wires CI/CD + Fly deploys.
