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

  // Auth (loose in Phase 2; tightened in Phase 3 when actually used)
  JWT_ACCESS_SECRET: optionalSecret(),
  JWT_REFRESH_SECRET: optionalSecret(),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  ARGON2_MEMORY_KIB: z.coerce.number().int().positive().default(65536),
  ARGON2_ITERATIONS: z.coerce.number().int().positive().default(3),
  ARGON2_PARALLELISM: z.coerce.number().int().positive().default(4),
  COOKIE_DOMAIN: z.string().default('localhost'),
  CSRF_SECRET: optionalSecret(),
  TOKEN_ENCRYPTION_KEY: optionalSecret(),

  // CORS allowlist (comma-separated). Falls back to FRONTEND_PUBLIC_URL.
  CORS_ALLOWED_ORIGINS: optionalSecret(),

  // Observability
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  SENTRY_DSN: z.string().optional(),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(),

  // Swagger toggle (defaults: on in dev, off in prod).
  SWAGGER_ENABLED: booleanString.optional(),
})

export type Env = z.infer<typeof envSchema>
