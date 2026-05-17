# Phase 2 — NestJS Backend Foundation

> Token cost: **medium-large** (~50–80k). Lots of small files; each one is short.

## Prerequisites
- Phases completed: **0** (monorepo), **1** (Prisma schema migrated and seeded).
- Required env vars (from `.env`): `DATABASE_URL`, `REDIS_URL`, `NODE_ENV`, `BACKEND_PORT`, `LOG_LEVEL`. Auth-related vars used later, can be unset in this phase.
- Required services: Postgres + Redis (`docker compose up -d`).

## Context for fresh session

You are in a Turborepo with `backend/` workspace. Phase 1 produced `backend/prisma/schema.prisma`, a Prisma client, `PrismaService`, `PrismaModule`. There is no NestJS bootstrap yet. Architecture reference: [`plan/01-architecture.md`](./01-architecture.md), especially §3 (API design — error envelope, pagination, versioning), §10 (error handling strategy), §11 (observability), §12 (security baseline).

This phase initializes the NestJS application, installs the cross-cutting infrastructure every later module assumes (global exception filter, Zod validation pipe, request-id middleware, logging interceptor, rate limiter, health checks, Swagger), and exposes a health endpoint that returns 200 only when DB + Redis are reachable. No domain modules yet — those start in Phase 3.

## Goal
A runnable NestJS application. `pnpm --filter backend dev` starts it on `BACKEND_PORT`. `GET /api/v1/health` returns the canonical shape with DB + Redis status. Swagger UI lives at `/api/v1/docs` and shows the health endpoint as the only documented route. Every request has a `requestId` header in the response, structured JSON logs in stdout, and the response body conforms to the architecture's success/error envelope.

## Deliverables (checklist)

### App bootstrap
- [ ] [`backend/package.json`](../backend/package.json) — add NestJS 10 core deps: `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-fastify`, `@nestjs/config`, `@nestjs/swagger`, `@nestjs/throttler`, `@nestjs/terminus`, `fastify`, `@fastify/helmet`, `@fastify/cookie`, `@fastify/cors`, `reflect-metadata`, `rxjs`, `zod`, `pino`, `pino-pretty` (dev), `ulid`, `ioredis`. Scripts: `dev` → `nest start --watch`, `build` → `nest build`, `start` → `node dist/main.js`.
- [ ] [`backend/nest-cli.json`](../backend/nest-cli.json) — minimal config, source root `src`.
- [ ] [`backend/tsconfig.json`](../backend/tsconfig.json) — extends `@app/config/tsconfig/nestjs.json`, sets `outDir: dist`, `rootDir: src`, includes `src/**/*`.
- [ ] [`backend/src/main.ts`](../backend/src/main.ts) — Fastify adapter, helmet (CSP off here; Phase 21 tightens), cookie, cors (configurable origin list from env), global pipes/filters/interceptors registration, Swagger setup at `/api/v1/docs`, graceful shutdown on `SIGTERM`/`SIGINT`. Listen on `0.0.0.0:BACKEND_PORT`. Logger from `@app/observability`.
- [ ] [`backend/src/app.module.ts`](../backend/src/app.module.ts) — imports `ConfigModule.forRoot({ validate, isGlobal: true })`, `PrismaModule`, `RedisModule` (Phase 2 adds this), `ThrottlerModule`, `HealthModule`. No domain modules yet.

### Config
- [ ] [`backend/src/config/env.schema.ts`](../backend/src/config/env.schema.ts) — Zod schema for every env var consumed at boot. Coerce numerics. `safeParse` on app boot; on failure, log a structured error listing missing/invalid keys and `process.exit(1)`.
- [ ] [`backend/src/config/env.service.ts`](../backend/src/config/env.service.ts) — strongly-typed wrapper over `ConfigService` (`env.get('JWT_ACCESS_SECRET')` is typed `string`, not `string | undefined`).
- [ ] [`backend/src/config/env.validate.ts`](../backend/src/config/env.validate.ts) — passed to `ConfigModule.forRoot({ validate })`.

### Common middleware/filters/pipes/interceptors
- [ ] [`backend/src/common/middleware/request-id.middleware.ts`](../backend/src/common/middleware/request-id.middleware.ts) — generates a `ulid()` if the incoming `x-request-id` is absent, attaches to `req.id`, sets it back on the response header `x-request-id`. Adds to pino's per-request child logger via Fastify's `request.log` API.
- [ ] [`backend/src/common/filters/http-exception.filter.ts`](../backend/src/common/filters/http-exception.filter.ts) — catches `HttpException`, `BusinessException`, `ZodError`, and everything else. Normalizes to:
  ```json
  { "error": { "code": "...", "message": "...", "details": [...], "requestId": "...", "documentationUrl": "..." } }
  ```
  - Logs at `warn` for 4xx, `error` for 5xx, including a stack trace for 5xx.
  - Sends `INTERNAL_ERROR` for anything unrecognized in production; in development, sends the raw class name + stack in `details` for ease of debugging.
  - Sentry integration is a stub in this phase (just a `// TODO: phase 20`).
- [ ] [`backend/src/common/exceptions/business.exception.ts`](../backend/src/common/exceptions/business.exception.ts) — `class BusinessException extends HttpException` with `code: ErrorCode`, `details?: object`. Constructor: `new BusinessException({ status, code, message, details? })`.
- [ ] [`backend/src/common/pipes/zod-validation.pipe.ts`](../backend/src/common/pipes/zod-validation.pipe.ts) — `class ZodValidationPipe<T extends ZodSchema> implements PipeTransform`. On `safeParse` failure, throws a `BusinessException({ status: 400, code: 'VALIDATION_ERROR', message: 'Invalid input', details: error.issues })`.
  - Usage pattern: `@Body(new ZodValidationPipe(createLessonSchema)) body: CreateLessonInput`.
- [ ] [`backend/src/common/interceptors/logging.interceptor.ts`](../backend/src/common/interceptors/logging.interceptor.ts) — wraps every handler. Logs at `info` on completion with fields: `route`, `method`, `status`, `durationMs`, `userId` (if available via request.user), `requestId`. PII redaction handled by the pino redact list from `@app/observability`.
- [ ] [`backend/src/common/interceptors/transform.interceptor.ts`](../backend/src/common/interceptors/transform.interceptor.ts) — pass-through for now. Documented as the future home of `data`/`pageInfo` envelope normalization, but the architecture says single resources return bare objects, so this stays mostly empty in Phase 2.
- [ ] [`backend/src/common/decorators/`](../backend/src/common/decorators/) — empty placeholders (`current-user.decorator.ts`, `roles.decorator.ts`, `public.decorator.ts`) implementing the obvious thing (`createParamDecorator((data, ctx) => ctx.switchToHttp().getRequest().user)`). Auth wiring happens in Phase 3.

### Redis client
- [ ] [`backend/src/redis/redis.module.ts`](../backend/src/redis/redis.module.ts) — `@Global() @Module`, exports a `REDIS_CLIENT` token bound to a singleton `ioredis` instance. Handles `error` events with logger.error, retries with exponential backoff.
- [ ] [`backend/src/redis/redis.service.ts`](../backend/src/redis/redis.service.ts) — thin wrapper exposing typed helpers (`getJson<T>(key)`, `setJson(key, value, ttlSeconds)`, `incrWithTtl(key, ttlSeconds)`). Future Auth, Throttler, BullMQ all use this same client.

### Rate limiting
- [ ] [`backend/src/common/throttler/throttler.module.config.ts`](../backend/src/common/throttler/throttler.module.config.ts) — `ThrottlerModule.forRoot` with Redis storage adapter. Two named buckets defined here, used via `@Throttle()` decorators in later phases:
  - `default`: 60 req/min per IP.
  - `auth`: 10 req/min per IP (applied to /auth/* in Phase 3).
  - `ai`: 30 req/min per userId (applied to AI gateway in Phase 5).

### Health checks
- [ ] [`backend/src/modules/health/health.module.ts`](../backend/src/modules/health/health.module.ts) — `TerminusModule`-backed.
- [ ] [`backend/src/modules/health/health.controller.ts`](../backend/src/modules/health/health.controller.ts) — `GET /api/v1/health` returns Terminus health indicator output normalized to:
  ```json
  {
    "status": "ok",
    "checks": {
      "database": { "status": "up", "latencyMs": 4 },
      "redis":    { "status": "up", "latencyMs": 2 }
    },
    "version": "<git sha or package.json version>",
    "uptimeSeconds": 123
  }
  ```
  - Returns 200 only if both indicators are up; 503 otherwise. **Public** (no auth) and **CSRF-exempt**.
  - Add a `GET /api/v1/health/live` returning `200 ok` always (liveness; Kubernetes/Fly probe).
  - Add a `GET /api/v1/health/ready` returning 200 only when both DB and Redis are reachable (readiness probe).
- [ ] [`backend/src/modules/health/indicators/`](../backend/src/modules/health/indicators/) — `database.indicator.ts` runs `SELECT 1`, `redis.indicator.ts` runs `PING`.

### Swagger / OpenAPI
- [ ] In [`main.ts`](../backend/src/main.ts), configure `DocumentBuilder` with title "Teacher Assistant API", version from `package.json`, server URLs from env, security scheme `bearer`. Mount at `/api/v1/docs`. Hide it in production via env flag `SWAGGER_ENABLED` (default true in dev, false in prod).
- [ ] Configure `SwaggerModule.setup` with `useGlobalPrefix: true` so all paths render under `/api/v1`.

### URL prefix
- [ ] In `main.ts`, call `app.setGlobalPrefix('api/v1')`. Exempt the liveness path so Fly's edge probe doesn't need to know the version.

### Tests
- [ ] [`backend/test/health.e2e-spec.ts`](../backend/test/health.e2e-spec.ts) — Supertest. Starts the full app, hits `/api/v1/health`, asserts `200`, asserts both checks `up`. A second test stubs the DB indicator to fail and asserts `503` and `database.status: "down"`.
- [ ] [`backend/test/error-envelope.e2e-spec.ts`](../backend/test/error-envelope.e2e-spec.ts) — adds a temporary `GET /api/v1/_test/throw` route inside the test (or via a test-only module) and asserts the response shape includes `error.code`, `error.message`, `error.requestId`.
- [ ] [`backend/test/request-id.e2e-spec.ts`](../backend/test/request-id.e2e-spec.ts) — assert response has `x-request-id`, and that the same value is echoed when supplied as a request header.

## Implementation guidance

- **Fastify over Express**: NestJS supports both. Fastify is ~2× faster and has a cleaner plugin model. We use Fastify everywhere; helmet/cookie/cors come from the `@fastify/*` family, not their Express equivalents.
- **Logger**: do NOT use NestJS's default `Logger`. Pass our pino logger from `@app/observability` to `NestFactory.create({ logger: ... })` via a custom `LoggerService` adapter.
- **Graceful shutdown**: `app.enableShutdownHooks()` is required for `onModuleDestroy` on `PrismaService` and `RedisService` to fire. Without it, connections leak on SIGTERM.
- **CORS allowlist**: an array, from `FRONTEND_PUBLIC_URL` plus dev origins. Never `*`.
- **CSRF**: not enabled in this phase. Phase 3 (auth) introduces it scoped to cookie-authenticated routes.
- **Test setup**: use NestJS's `Test.createTestingModule()`. Bind the same Fastify adapter. Reset DB state between tests via a Prisma helper that truncates known tables.
- **Avoid the `ConfigService.get('FOO', { infer: true })` pattern** — it's fragile. Always go through `EnvService` for typed access.
- **No domain modules** in this phase. Resist the urge.

## Success criteria (verification commands)

```bash
# From repo root, dependencies ready
pnpm install
docker compose -f infrastructure/docker-compose.yml up -d

# Backend boots
pnpm --filter backend run db:migrate:deploy
pnpm --filter backend dev &
sleep 3

# Health is up
curl -s http://localhost:3001/api/v1/health/live      # {"status":"ok"}
curl -s http://localhost:3001/api/v1/health/ready     # 200 with db+redis up
curl -s -i http://localhost:3001/api/v1/health | head -1
# Expected: HTTP/1.1 200

# Request-id roundtrip
curl -s -i -H "x-request-id: 01ABCDE" http://localhost:3001/api/v1/health | grep -i 'x-request-id'
# Expected: x-request-id: 01ABCDE

# Error envelope (404)
curl -s http://localhost:3001/api/v1/does-not-exist | jq
# Expected: { "error": { "code": "NOT_FOUND", "message": "...", "requestId": "..." } }

# Swagger
open http://localhost:3001/api/v1/docs   # or curl and grep for the title

# Tests
pnpm --filter backend test
# Expected: 3+ tests pass (health, error-envelope, request-id).

# Lint + typecheck
pnpm --filter backend lint
pnpm --filter backend typecheck

# Stop
kill %1
```

## Anti-goals (do NOT do in this phase)

- Do not implement authentication. Phase 3 owns it.
- Do not add domain modules (users, classrooms, etc.). Phase 4+.
- Do not wire Sentry or OpenTelemetry. Phase 20.
- Do not add CSP, HSTS, or strict CORS rules beyond the default origin list. Phase 21 hardens.
- Do not add WebSocket gateway. Phase 9.
- Do not implement `data`/`pageInfo` envelope at the framework level. List endpoints return that shape explicitly from each controller — uniformity by convention, not magic.

## Trade-offs

- **Fastify** is less popular than Express in NestJS guides — most StackOverflow answers assume Express. Acceptable trade for the speedup.
- **Global ValidationPipe via Zod, not class-validator**: keeps us aligned with `@app/zod-schemas`. We pay with slightly more code at the controller (`@Body(new ZodValidationPipe(schema))`) but win the shared FE/BE schema.

## Handoff to next phase

After this phase:
- `pnpm --filter backend dev` brings up a working server.
- Health endpoints prove DB + Redis connectivity through DI.
- Every response carries a request ID, structured JSON logs include it, and the error envelope is in place.
- Swagger docs render `/api/v1/health/*` and nothing else.
- Two integration tests pass and run in CI.

Phase 3 picks up here and builds the auth module: Argon2id password hashing, JWT access + refresh tokens, Google OAuth, session/refresh-token persistence, RolesGuard, and rate-limited `/auth/*` routes.
