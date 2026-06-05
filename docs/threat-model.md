# Threat Model

This STRIDE pass covers the v1 launch surface. Each row names the regression test or audit gate
that must fail when the mitigation is removed.

## Registration and Login

| Threat | STRIDE | Mitigation | Regression test | Owner |
| --- | --- | --- | --- | --- |
| Credential stuffing | Spoofing | `auth` bucket: 10 requests/minute/IP; Argon2 password hashes. | `backend/test/security/owasp.spec.ts` A07 and `pnpm security:audit` | Backend |
| Cookie theft or cross-site refresh | Spoofing, Tampering | `Secure`, `HttpOnly`, `SameSite=Lax`, scoped refresh path, double-submit CSRF. | `backend/test/security/owasp.spec.ts` A04 | Backend |
| Refresh-token replay | Spoofing | Rotate opaque refresh tokens and revoke the token family on reuse. | `backend/test/security/owasp.spec.ts` A07 | Backend |
| OAuth token disclosure | Information disclosure | AES-256-GCM ciphertext in Prisma `Bytes`; decrypt-only rollover slot. | `backend/test/security/owasp.spec.ts` A02 and `backend/test/encryption.spec.ts` | Backend |

## AI Generation

| Threat | STRIDE | Mitigation | Regression test | Owner |
| --- | --- | --- | --- | --- |
| Denial of wallet | Denial of service | `ai` bucket: 30 requests/minute/user plus daily budget enforcement. | `backend/test/security/owasp.spec.ts` A04 | Backend |
| Forged internal AI request | Spoofing | Constant-time `AI_INTERNAL_TOKEN` check with two-token rollover. | `ai-service/tests/test_shared_secret.py` | AI service |
| Arbitrary outbound URL fetch | Tampering | Future URL import code must call `assertSafeOutboundUrl` with explicit hosts. | `backend/test/security/owasp.spec.ts` A10 | Backend |

## ClassScribe

| Threat | STRIDE | Mitigation | Regression test | Owner |
| --- | --- | --- | --- | --- |
| Audio leakage across teachers | Information disclosure | Session ownership checks before join and private R2 keys. | `backend/test/scribe/consent-and-ordering.e2e-spec.ts` | Backend |
| Missing consent record | Repudiation | Persist consent version and require consent before socket join. | `backend/test/scribe/consent-and-ordering.e2e-spec.ts` | Backend |
| Audio flood | Denial of service | Socket `audioChunk` bucket: 100 messages/second/user. | `pnpm security:audit` plus source review | Realtime |

## Admin Actions

| Threat | STRIDE | Mitigation | Regression test | Owner |
| --- | --- | --- | --- | --- |
| Teacher invokes admin action | Elevation of privilege | JWT role, permission guard, reason-required audit log. | `backend/test/admin/permissions.e2e-spec.ts` | Backend |
| Impersonation outlives approval | Elevation of privilege | Short-lived access-only impersonation token and server-side revocation. | `backend/test/admin/impersonation.e2e-spec.ts` | Backend |
| Audit log alteration | Repudiation | Append-only audit table trigger. | `backend/test/admin/audit.e2e-spec.ts` | Backend |

## Webhooks and Uploads

| Threat | STRIDE | Mitigation | Regression test | Owner |
| --- | --- | --- | --- | --- |
| Forged Resend bounce | Tampering | Verify raw body with Resend/Svix signature before processing. | `backend/test/notifications/resend-webhook.e2e-spec.ts` | Backend |
| MIME spoofed image | Tampering | Signed MIME, exact post-upload metadata check, magic-byte validation, delete on mismatch. | `backend/test/files/ttl-expiry.e2e-spec.ts` | Backend |
| Oversized upload | Denial of service | Per-kind cap and exact post-upload size verification. | `backend/test/files/size-limit.e2e-spec.ts` | Backend |

## OWASP Top 10 Mapping

| Category | Control | Regression |
| --- | --- | --- |
| A01 Broken Access Control | Classroom ownership predicates | `owasp.spec.ts` A01 |
| A02 Cryptographic Failures | OAuth ciphertext stored as `Bytes` | `owasp.spec.ts` A02 |
| A03 Injection | Prisma parameterized title search | `owasp.spec.ts` A03 |
| A04 Insecure Design | CSRF and per-user AI throttling | `owasp.spec.ts` A04 |
| A05 Security Misconfiguration | Helmet, nonce CSP, strict CORS | `owasp.spec.ts` A05 |
| A06 Vulnerable Components | `pnpm audit`, `pip-audit`, Renovate | `owasp.spec.ts` A06 |
| A07 Authentication Failures | Refresh family revocation | `owasp.spec.ts` A07 |
| A08 Software and Data Integrity | Docker digest lockfile | `owasp.spec.ts` A08 |
| A09 Logging and Monitoring | Request id plus Sentry capture on 5xx | `owasp.spec.ts` A09 |
| A10 SSRF | Explicit HTTPS host allowlist helper | `owasp.spec.ts` A10 |
