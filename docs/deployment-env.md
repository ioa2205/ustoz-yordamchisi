# Deployment Environment Guide

Use this guide with `docs/runbook.md`. Never commit real credentials. Copy `.env.example` into
gitignored `.env.staging` and `.env.production`, then replace local defaults with values for each
environment.

## Required Before The First Deploy

The backend will not boot without:

- `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`
- `BACKEND_PUBLIC_URL`, `FRONTEND_PUBLIC_URL`, `CORS_ALLOWED_ORIGINS`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`
- `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN`

The frontend needs `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_API_BASE_URL`,
`NEXT_PUBLIC_SOCKET_URL`, and `NEXT_PUBLIC_SITE_URL`. The AI service should receive the same
`AI_INTERNAL_TOKEN` as the backend and a `GEMINI_API_KEY` before AI features are enabled.

Keep staging and production values separate. Do not reuse generated secrets across environments.

## Values You Generate

Run these commands once per value. Save each output directly into the appropriate gitignored env
file or secret manager:

```powershell
# 64 hex characters: JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, WS_TOKEN_SECRET, CSRF_SECRET
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

# 32-byte base64 key: TOKEN_ENCRYPTION_KEY
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"

# 32+ character secrets: AUTH_SECRET, AI_INTERNAL_TOKEN, optional ARGON2_PEPPER
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"

# SHA-384 SRI for the Plausible URL copied from the dashboard
node -e "fetch(process.argv[1]).then(r=>r.arrayBuffer()).then(b=>console.log('sha384-'+require('node:crypto').createHash('sha384').update(Buffer.from(b)).digest('base64')))" "https://plausible.io/js/script.js"
```

Leave every `*_PREVIOUS` and `*_NEXT` value blank on the initial deploy. They are rollover slots;
use them only when following `docs/secrets.md`.

## Values From Providers

| Variables                                                | Where to obtain them                                                                                                                                                                                                    |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`, `DIRECT_URL`                             | Create a Supabase project. Copy the transaction pooler URL for `DATABASE_URL` and direct port `5432` URL for `DIRECT_URL` from the dashboard's Connect panel. Keep the Prisma query parameters shown in `.env.example`. |
| `REDIS_URL`                                              | Create an Upstash Redis database and copy its TLS `rediss://` connection URL.                                                                                                                                           |
| `GEMINI_API_KEY`                                         | Create an API key in Google AI Studio.                                                                                                                                                                                  |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`               | Create a Google OAuth web client. Add the exact production and staging callback URLs from `.env.example`, replacing localhost with the environment API hostname.                                                        |
| `R2_*`                                                   | Create Cloudflare R2 public and private buckets, then create a bucket-scoped Object Read and Write token. The confirmation screen shows the access key ID and secret access key. See `infrastructure/r2/README.md`.     |
| `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`                | Create a sending-only Resend API key restricted to the sending domain. Add a webhook after the backend is reachable and copy its `whsec_...` signing secret.                                                            |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`                          | Use the Eskiz.uz service account for SMS. Leave blank until SMS is enabled.                                                                                                                                             |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Create separate Cloudflare Turnstile widgets for staging and production. The site key is public; the secret key stays backend-only.                                                                                     |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`                   | Create Sentry projects and copy their DSNs. The browser DSN is intentionally public.                                                                                                                                    |
| `OTEL_EXPORTER_OTLP_*`, `GRAFANA_LOKI_*`                 | Copy connection details from the Grafana Cloud OpenTelemetry and Loki connection panels. See `docs/observability.md`.                                                                                                   |
| `NEXT_PUBLIC_PLAUSIBLE_*`                                | Add the production site in Plausible. Copy the exact script URL from the site's installation snippet and calculate its SHA-384 SRI hash. Leave blank to disable analytics in staging or preview.                        |

Official provider references:

- [Fly secrets](https://fly.io/docs/apps/secrets/)
- [Install flyctl](https://fly.io/docs/flyctl/install/)
- [Fly access tokens](https://fly.io/docs/security/tokens/)
- [Supabase connection strings](https://supabase.com/docs/reference/postgres/connection-strings)
- [Upstash Redis quickstart](https://upstash.com/docs/redis/overall/getstarted)
- [Cloudflare R2 S3 credentials](https://developers.cloudflare.com/r2/get-started/s3/)
- [Cloudflare Turnstile widget setup](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/)
- [Google OAuth web server flow](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key)
- [Resend API keys](https://resend.com/docs/dashboard/api-keys/introduction)
- [Grafana Cloud OTLP endpoint](https://grafana.com/docs/grafana-cloud/monitor-applications/application-observability/otlp-gateway/)
- [Plausible site script](https://plausible.io/docs/plausible-script)

## Environment URLs

Use these production values unless the domain plan changes:

```dotenv
BACKEND_PUBLIC_URL=https://api.ustoz-yordamchisi.uz
FRONTEND_PUBLIC_URL=https://ustoz-yordamchisi.uz
CORS_ALLOWED_ORIGINS=https://ustoz-yordamchisi.uz
COOKIE_DOMAIN=.ustoz-yordamchisi.uz
GOOGLE_OAUTH_REDIRECT_URI=https://api.ustoz-yordamchisi.uz/api/v1/auth/google/callback
GOOGLE_CALENDAR_REDIRECT_URI=https://api.ustoz-yordamchisi.uz/api/v1/integrations/google-calendar/callback
NEXT_PUBLIC_API_BASE_URL=https://api.ustoz-yordamchisi.uz/api/v1
NEXT_PUBLIC_SOCKET_URL=https://api.ustoz-yordamchisi.uz
AUTH_URL=https://ustoz-yordamchisi.uz
NEXT_PUBLIC_SITE_URL=https://ustoz-yordamchisi.uz
AI_SERVICE_URL=https://ta-ai.fly.dev
NEXT_PUBLIC_ENV=production
```

## Stage Fly Secrets

Install `flyctl`, sign in, and create the six Fly apps listed in `docs/runbook.md`. On Windows
PowerShell:

```powershell
.\scripts\sync-secrets.ps1 .env.staging backend ta-backend-staging
.\scripts\sync-secrets.ps1 .env.staging frontend ta-frontend-staging
.\scripts\sync-secrets.ps1 .env.staging ai ta-ai-staging

.\scripts\sync-secrets.ps1 .env.production backend ta-backend
.\scripts\sync-secrets.ps1 .env.production frontend ta-frontend
.\scripts\sync-secrets.ps1 .env.production ai ta-ai
```

On macOS, Linux, Git Bash, or WSL, use `scripts/sync-secrets.sh` with the same three arguments.

## GitHub Configuration

Create GitHub environments named `staging`, `preview`, and `production`. Add:

- Environment secrets: `FLY_API_TOKEN`, `SENTRY_AUTH_TOKEN`, `SMOKE_EMAIL`, `SMOKE_PASSWORD`
- Preview-only secret: `FLY_PREVIEW_ENV`
- Environment variables: the `STAGING_*` and `PRODUCTION_*` app and URL overrides when defaults do
  not fit, plus `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`,
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`,
  `NEXT_PUBLIC_PLAUSIBLE_SCRIPT_SRC`, and `NEXT_PUBLIC_PLAUSIBLE_SCRIPT_INTEGRITY`

Public frontend values are GitHub variables because Next.js embeds them during the Docker build.
Fly secrets provide the runtime configuration.
