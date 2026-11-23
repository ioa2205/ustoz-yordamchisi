import { z } from 'zod'

const booleanString = z
  .union([z.literal('true'), z.literal('false'), z.literal('1'), z.literal('0')])
  .transform((v) => v === 'true' || v === '1')

/** Treat empty strings (common in `KEY=` env lines) as `undefined`. */
const optionalSecret = (min = 1) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim().length === 0 ? undefined : v),
    z.string().min(min).optional(),
  )

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // Database
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),

  // Redis
  REDIS_URL: z.string().url(),

  // Backend
  BACKEND_PORT: z.coerce.number().int().positive().default(3001),
  BACKEND_PUBLIC_URL: z.string().url(),
  FRONTEND_PUBLIC_URL: z.string().url(),

  // Auth — Phase 3 promotes JWT secrets to required (16+ chars).
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_ACCESS_SECRET_PREVIOUS: optionalSecret(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET_PREVIOUS: optionalSecret(16),
  WS_TOKEN_SECRET: optionalSecret(16),
  WS_TOKEN_SECRET_PREVIOUS: optionalSecret(16),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  JWT_ISSUER: z.string().default('ustoz-yordamchisi'),
  JWT_AUDIENCE: z.string().default('ustoz-yordamchisi-clients'),
  ARGON2_MEMORY_KIB: z.coerce.number().int().positive().default(65536),
  ARGON2_ITERATIONS: z.coerce.number().int().positive().default(3),
  ARGON2_PARALLELISM: z.coerce.number().int().positive().default(4),
  ARGON2_PEPPER: optionalSecret(),
  COOKIE_DOMAIN: z.string().default('localhost'),
  CSRF_SECRET: z.string().min(16),
  TOKEN_ENCRYPTION_KEY: optionalSecret(),
  TOKEN_ENCRYPTION_KEY_PREVIOUS: optionalSecret(),

  // Google OAuth (optional; routes 503 when unset)
  GOOGLE_CLIENT_ID: optionalSecret(),
  GOOGLE_CLIENT_SECRET: optionalSecret(),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().url().optional(),
  // Google Calendar integration callback. Distinct redirect URI + calendar
  // scope from the login flow above. Falls back to
  // `${BACKEND_PUBLIC_URL}/api/v1/integrations/google-calendar/callback`.
  GOOGLE_CALENDAR_REDIRECT_URI: z.string().url().optional(),

  // CORS allowlist (comma-separated). Falls back to FRONTEND_PUBLIC_URL.
  CORS_ALLOWED_ORIGINS: optionalSecret(),

  // AI microservice
  AI_SERVICE_URL: z.string().url(),
  AI_INTERNAL_TOKEN: z.string().min(16),
  AI_INTERNAL_TOKEN_NEXT: optionalSecret(16),
  AI_DAILY_BUDGET_USD: z.coerce.number().nonnegative().default(200),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  GEMINI_API_KEY: optionalSecret(),
  GEMINI_DEFAULT_MODEL: z.string().default('gemini-2.5-flash'),
  GEMINI_REASONING_MODEL: z.string().default('gemini-2.5-pro'),
  GEMINI_IMAGE_MODEL: z.string().default('gemini-2.5-flash-image-preview'),
  CLASS_SCRIBE_CONSENT_VERSION: z.string().min(1).default('2026-01-15'),

  // Storage (Cloudflare R2). Optional in dev/test; the files module falls
  // back to a local signed-upload stand-in when credentials are absent.
  R2_ACCOUNT_ID: optionalSecret(),
  R2_ACCESS_KEY_ID: optionalSecret(),
  R2_SECRET_ACCESS_KEY: optionalSecret(),
  R2_BUCKET_PUBLIC: optionalSecret(),
  R2_BUCKET_PRIVATE: optionalSecret(),
  R2_PUBLIC_BASE_URL: optionalSecret(),

  // Notifications
  RESEND_API_KEY: optionalSecret(),
  RESEND_WEBHOOK_SECRET: optionalSecret(16),
  EMAIL_FROM: z.string().default('Ustoz Yordamchisi <no-reply@ustoz-yordamchisi.uz>'),
  MAILCATCHER_SMTP_URL: z.string().url().default('smtp://localhost:1025'),
  ESKIZ_EMAIL: optionalSecret(),
  ESKIZ_PASSWORD: optionalSecret(),
  ESKIZ_BASE_URL: z.string().url().default('https://notify.eskiz.uz/api'),

  // Marketing contact form. Turnstile verifies the public POST /contact; when
  // the secret is unset (dev/test/CI) verification is skipped so the form still
  // works locally. New submissions are emailed to SALES_INBOX_EMAIL.
  TURNSTILE_SECRET_KEY: optionalSecret(),
  TURNSTILE_VERIFY_URL: z
    .string()
    .url()
    .default('https://challenges.cloudflare.com/turnstile/v0/siteverify'),
  SALES_INBOX_EMAIL: z.string().email().default('sales@ustoz-yordamchisi.uz'),

  // Observability
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  SENTRY_DSN: z.string().optional(),
  SENTRY_RELEASE: z.string().optional(),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: z.string().optional(),
  OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: z.string().optional(),
  OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(),
  GRAFANA_LOKI_URL: z.string().optional(),
  GRAFANA_LOKI_USERNAME: optionalSecret(),
  GRAFANA_LOKI_API_KEY: optionalSecret(),

  // Swagger toggle (defaults: on in dev, off in prod).
  SWAGGER_ENABLED: booleanString.optional(),
  CSP_REPORT_ONLY: booleanString.default('false'),

  // Job runtime mode. `off` → API only (producers, no processors).
  // `on` → worker only (producers + processors, no HTTP). `both` → in-process
  // (HTTP + producers + processors). Default `off` for the API Fly app.
  WORKER_MODE: z.enum(['off', 'on', 'both']).default('off'),

  // Opt-in, reversible idle mode for a single combined Railway API/worker.
  IDLE_MODE_ENABLED: booleanString.default('false'),
  IDLE_TIMEOUT_MS: z.coerce.number().int().min(10_000).default(120_000),

  // Admin / GDPR (Phase 11b)
  // Grace window before a scheduled account deletion is hard-executed.
  GDPR_DELETE_GRACE_DAYS: z.coerce.number().int().positive().default(30),
  // Hard cap on an impersonation session's lifetime.
  IMPERSONATION_MAX_MINUTES: z.coerce.number().int().positive().max(240).default(60),
})

export type Env = z.infer<typeof envSchema>
