# Secrets Inventory and Rotation Runbook

Production secrets live in Fly secrets. CI-only credentials live in GitHub Actions secrets. The
committed `.env.example` contains names and local defaults only; `.env` is gitignored.

## Inventory

| Secret | Store | Rotation cadence | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | Fly secrets | 90 days | Managed Postgres credentials. |
| `REDIS_URL` | Fly secrets | 90 days | Includes the Upstash password. |
| `JWT_ACCESS_SECRET` | Fly secrets | 90 days | Active access-token signer. |
| `JWT_ACCESS_SECRET_PREVIOUS` | Fly secrets | Rollover only | Temporary verifier slot. |
| `JWT_REFRESH_SECRET` | Fly secrets | 90 days | Reserved for refresh JWTs; v1 refresh tokens are opaque hashes. |
| `WS_TOKEN_SECRET` | Fly secrets | 90 days | Active Socket.IO handshake signer. |
| `WS_TOKEN_SECRET_PREVIOUS` | Fly secrets | Rollover only | Temporary verifier slot. |
| `CSRF_SECRET` | Fly secrets | 90 days | Fastify signed-cookie secret. |
| `ARGON2_PEPPER` | Fly secrets | Annual | Optional; rotation requires dual-verify migration. |
| `TOKEN_ENCRYPTION_KEY` | Fly secrets | 90 days | Active AES-256-GCM key for OAuth token ciphertexts. |
| `TOKEN_ENCRYPTION_KEY_PREVIOUS` | Fly secrets | Rollover only | Temporary decrypt-only slot. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Fly secrets | Annual | OAuth application credentials. |
| `AI_INTERNAL_TOKEN`, `AI_INTERNAL_TOKEN_NEXT` | Fly secrets | 90 days | Backend-to-AI shared secret with two-token overlap. |
| `GEMINI_API_KEY` | Fly secrets | 90 days | Gemini provider credential. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Fly secrets | 90 days | Cloudflare R2 API credentials. |
| `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` | Fly secrets | 90 days | Email send key and Svix webhook signing secret. |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` | Fly secrets | 90 days | SMS provider login. |
| `TURNSTILE_SECRET_KEY` | Fly secrets | Annual | Contact-form verification. |
| `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_HEADERS`, `GRAFANA_LOKI_API_KEY` | Fly secrets | 90 days | Observability ingestion credentials. |
| `AUTH_SECRET` | Fly secrets | 90 days | Auth.js encrypted-session cookie secret. |
| `SENTRY_AUTH_TOKEN` | GitHub Actions secret | 90 days | Source-map upload only. |

Public values such as origins, bucket names, DSN-adjacent URLs, model names, and
`NEXT_PUBLIC_*` values are deployment configuration, not secrets.

## Rotation Runbooks

### JWT and Socket Secrets

1. Generate new random values for `JWT_ACCESS_SECRET` and `WS_TOKEN_SECRET`.
2. Set the current values into `JWT_ACCESS_SECRET_PREVIOUS` and `WS_TOKEN_SECRET_PREVIOUS`.
3. Set the new active values and deploy the backend.
4. Wait at least one access-token TTL plus one Socket.IO token TTL.
5. Remove both `*_PREVIOUS` values and deploy again.

New access tokens carry a key id. Tokens issued before the rollover did not; during the overlap
window they are verified with the previous key. V1 refresh tokens are opaque random values, so
refresh rotation is handled by the refresh-token family table rather than `JWT_REFRESH_SECRET`.

### AI Internal Token

1. Generate a new token and set it as `AI_INTERNAL_TOKEN_NEXT` on the AI service.
2. Deploy the AI service so it accepts both values.
3. Set the backend `AI_INTERNAL_TOKEN` to the new value and deploy the backend.
4. Set the AI service `AI_INTERNAL_TOKEN` to the new value, clear `AI_INTERNAL_TOKEN_NEXT`, and deploy.

### OAuth Token Encryption Key

1. Generate a 32-byte base64 key: `openssl rand -base64 32`.
2. Move the current key to `TOKEN_ENCRYPTION_KEY_PREVIOUS`.
3. Set the new key as `TOKEN_ENCRYPTION_KEY` and deploy workers and API.
4. Run the background re-encryption job when it is introduced; until then, reconnect existing
   Google Calendar integrations before removing the previous key.
5. Remove `TOKEN_ENCRYPTION_KEY_PREVIOUS` only after all ciphertexts have been rewritten.

### Database, R2, and Resend

1. Database: rotate the managed Postgres password, update `DATABASE_URL` and `DIRECT_URL`, deploy,
   then revoke the old credential.
2. R2: create a replacement API token in Cloudflare, update the three R2 Fly secrets, deploy, test
   upload/download, then revoke the old token.
3. Resend: create a replacement API key, update `RESEND_API_KEY`, deploy, send a test email, then
   revoke the old key. Rotate `RESEND_WEBHOOK_SECRET` by creating a replacement webhook endpoint,
   deploy the new secret, verify signed delivery, then remove the old endpoint.

## Verification

After every rotation, check `/health/ready`, run a login and refresh flow, connect a ClassScribe
socket, upload and download a file, and inspect Sentry for new authentication failures.
