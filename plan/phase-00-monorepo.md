# Phase 0 — Monorepo + Tooling

> Token cost: **medium** (~30–60k of tool output). Sets the foundation every later phase assumes.

## Prerequisites
- Phases completed: none.
- Required env vars: none yet (this phase creates `.env.example`).
- Required services running: none yet (this phase creates the `docker-compose.yml` you'll start in Phase 1).
- Local toolchain assumed: Node 22.x, pnpm 9.x, Docker Desktop, git, a text editor.

## Context for fresh session

> Paste this block into a new Claude Code session at the start.

You are rebuilding the Teacher Assistant SaaS at `d:\Salom2205\Projects\ML Projects\ustoz-yordamchisi\`. The new code lives in three top-level deployable folders (`frontend/`, `backend/`, `ai-service/`) plus shared TypeScript libraries in `packages/`.

Locked stack: Turborepo + pnpm 9 workspaces; Next.js 15 + React 19 + Tailwind 4 + shadcn/ui; NestJS 10 + Node 22 LTS; Python 3.12 + FastAPI; PostgreSQL 16 + Redis 7; Prisma 6; Auth.js v5 (FE) + Passport JWT (BE); Socket.io 4 with Redis adapter; BullMQ 5; Zod 3; Vitest / Playwright / Supertest / pytest; Cloudflare R2 (S3-compatible); Resend; Sentry + OpenTelemetry → Grafana Cloud; pino structured logs; Docker + Fly.io.

Architecture reference: [`plan/01-architecture.md`](./01-architecture.md). Section 1 has the canonical directory tree, section 5 has the shared-package list, section 15 has naming conventions.

This phase is **the scaffold**. Nothing in `frontend/`, `backend/`, or `ai-service/` is wired up yet — those are later phases. You are creating the directories, the workspace config, the shared `packages/`, the dev-time Docker Compose, the `.env.example`, and the CI skeleton.

## Goal
Stand up a clean Turborepo + pnpm monorepo with `frontend/`, `backend/`, `ai-service/`, and `packages/{types,zod-schemas,ui,config,observability}`. Each workspace has a `package.json` and a `tsconfig.json` that extends the shared base. A `docker-compose.yml` starts Postgres 16 + Redis 7 locally. A `.env.example` documents every variable that any future phase will use. A minimal GitHub Actions CI runs `pnpm install`, `pnpm lint`, `pnpm typecheck`, and `pnpm test` and passes against an empty repo.

## Deliverables (checklist)

- [ ] [`.nvmrc`](../.nvmrc) — single line: `22`.
- [ ] [`package.json`](../package.json) at root: `"private": true`, `"packageManager": "pnpm@9.x"`, scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `format`, `clean`. All scripts proxy to `turbo run <task>`.
- [ ] [`pnpm-workspace.yaml`](../pnpm-workspace.yaml): `packages: ['frontend', 'backend', 'packages/*']`. Note: `ai-service` is Python and intentionally not a pnpm workspace.
- [ ] [`turbo.json`](../turbo.json) with pipeline:
  - `build`: `dependsOn: ['^build']`, `outputs: ['dist/**', '.next/**']`
  - `lint`, `typecheck`, `test`: no deps, no outputs (cached on file inputs).
  - `dev`: `cache: false`, `persistent: true`.
  - `db:generate`, `db:migrate`, `db:seed`: backend-scoped (filtered by workspace name).
- [ ] [`.gitignore`](../.gitignore) — covers `node_modules`, `.next`, `dist`, `coverage`, `.turbo`, `.env`, `.env.local`, OS junk, `*.log`, `.idea`, `.vscode/*` (keep `.vscode/extensions.json`), Python `__pycache__`, `.venv`, `.pytest_cache`.
- [ ] [`packages/config/`](../packages/config/) — published as `@app/config`:
  - `tsconfig/base.json`: `target: ES2022`, `module: ESNext`, `moduleResolution: bundler`, `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `verbatimModuleSyntax: true`, `isolatedModules: true`, `skipLibCheck: true`.
  - `tsconfig/nextjs.json` extends base with JSX + DOM lib.
  - `tsconfig/nestjs.json` extends base with `emitDecoratorMetadata` + `experimentalDecorators`.
  - `tsconfig/lib.json` extends base for buildable libraries.
  - `eslint/index.js`: ESLint 9 flat config. Rules: `@typescript-eslint/recommended-type-checked`, `import/order` enforced, `no-floating-promises` error, `consistent-type-imports` error.
  - `prettier/index.js`: tabs off, semis off, single quotes, trailing commas all, print width 100.
  - `tailwind/index.js`: shared Tailwind preset with our color/spacing/font tokens.
- [ ] [`packages/types/`](../packages/types/) — `@app/types`:
  - Skeleton `src/index.ts` exporting `domain/role.ts`, `domain/locale.ts`, `domain/error-code.ts` (initial enum union with `INTERNAL_ERROR`, `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`).
  - Empty `src/api/.gitkeep` (filled by OpenAPI codegen later).
- [ ] [`packages/zod-schemas/`](../packages/zod-schemas/) — `@app/zod-schemas`:
  - `src/index.ts` exporting from per-feature files. Phase 0 ships one starter: `src/common/pagination.ts` with `paginationQuerySchema` and `paginatedResponseSchema(itemSchema)`.
- [ ] [`packages/ui/`](../packages/ui/) — `@app/ui`:
  - Tailwind preset re-export, `src/lib/cn.ts` helper (clsx + tailwind-merge). No components yet — those come in Phase 12 alongside shadcn init.
- [ ] [`packages/observability/`](../packages/observability/) — `@app/observability`:
  - `src/logger.ts` exports `createLogger(name: string)` returning a pino logger with redaction for `req.headers.authorization`, `password`, `passwordHash`, `accessToken`, `refreshToken`.
  - `src/sentry.ts` and `src/otel.ts` exist as stubs that throw on call — Phase 20 wires them.
- [ ] [`frontend/package.json`](../frontend/package.json), [`backend/package.json`](../backend/package.json) — minimal stubs declaring `"name": "frontend"` / `"backend"`, `"private": true`, no source yet. Workspace dependencies on `@app/config`, `@app/types`, `@app/zod-schemas`, `@app/ui`, `@app/observability`.
- [ ] [`ai-service/`](../ai-service/) — empty Python project: `pyproject.toml` (Poetry or uv-style, declare Python 3.12), `app/__init__.py`, `app/main.py` with `app = FastAPI()` and a single `/health` returning `{"status":"ok"}`. `Dockerfile` skeleton (real wiring in Phase 5).
- [ ] [`infrastructure/docker-compose.yml`](../infrastructure/docker-compose.yml) — services:
  - `postgres`: image `postgres:16-alpine`, port `5432`, env `POSTGRES_USER/PASSWORD/DB` from `.env`, named volume, healthcheck via `pg_isready`.
  - `redis`: image `redis:7-alpine`, port `6379`, AOF on, healthcheck via `redis-cli ping`.
  - `mailcatcher` (or `mailhog`): port `1025` SMTP, `8025` web UI — for local Resend simulation.
- [ ] [`.env.example`](../.env.example) at root: every variable used anywhere in the rebuild, grouped by section, with comments. See "Environment variable reference" below.
- [ ] [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) — single job, Node 22, pnpm cache, runs `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Status: green on an empty repo.
- [ ] [`README.md`](../README.md) at root rewritten: one-paragraph project description, prereqs, `pnpm install`, `docker compose -f infrastructure/docker-compose.yml up -d`, `pnpm dev`. Link to `plan/README.md`.

### Environment variable reference for `.env.example`
```
# ---- Database ----
# Local dev uses dockerized Postgres; production uses Supabase (managed Postgres only).
# Both DATABASE_URL (pooled) and DIRECT_URL (non-pooled) are required by Prisma.
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/teacher_assistant
DIRECT_URL=postgresql://postgres:postgres@localhost:5432/teacher_assistant
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=teacher_assistant
# Production (Supabase) — set in Fly secrets, not committed:
#   DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
#   DIRECT_URL=postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres

# ---- Redis ----
# Local: dockerized Redis. Production: Upstash Redis (TLS URL).
REDIS_URL=redis://localhost:6379/0
# Production:
#   REDIS_URL=rediss://default:<password>@<region>.upstash.io:6379

# ---- Backend ----
NODE_ENV=development
BACKEND_PORT=3001
BACKEND_PUBLIC_URL=http://localhost:3001
FRONTEND_PUBLIC_URL=http://localhost:3000

# ---- Auth ----
JWT_ACCESS_SECRET=             # 64-char random; openssl rand -hex 32
JWT_REFRESH_SECRET=            # different 64-char random
JWT_ACCESS_TTL_SECONDS=900
JWT_REFRESH_TTL_DAYS=30
ARGON2_MEMORY_KIB=65536
ARGON2_ITERATIONS=3
ARGON2_PARALLELISM=4
COOKIE_DOMAIN=localhost
CSRF_SECRET=                   # 32-char random
TOKEN_ENCRYPTION_KEY=          # 32-byte base64; for OAuth-token AES-GCM at rest

# ---- Google OAuth ----
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3001/api/v1/auth/google/callback
GOOGLE_CALENDAR_REDIRECT_URI=http://localhost:3001/api/v1/integrations/google-calendar/callback

# ---- Frontend (Next.js) ----
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
AUTH_SECRET=                   # next-auth secret; 32+ chars
AUTH_URL=http://localhost:3000

# ---- AI service ----
AI_SERVICE_URL=http://localhost:8000
AI_INTERNAL_TOKEN=             # shared secret backend ↔ ai-service
GEMINI_API_KEY=
GEMINI_DEFAULT_MODEL=gemini-3-flash-preview
GEMINI_REASONING_MODEL=gemini-3-pro-preview
GEMINI_IMAGE_MODEL=gemini-3-pro-image-preview
AI_DAILY_BUDGET_USD=200

# ---- Storage (Cloudflare R2) ----
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_PUBLIC=
R2_BUCKET_PRIVATE=
R2_PUBLIC_BASE_URL=

# ---- Email (Resend) ----
RESEND_API_KEY=
EMAIL_FROM="Ustoz Yordamchisi <no-reply@ustoz-yordamchisi.uz>"

# ---- SMS (Eskiz.uz) ----
ESKIZ_EMAIL=
ESKIZ_PASSWORD=

# ---- Observability ----
SENTRY_DSN=
OTEL_EXPORTER_OTLP_ENDPOINT=
OTEL_EXPORTER_OTLP_HEADERS=
LOG_LEVEL=info

# ---- Misc ----
ADMIN_BOOTSTRAP_EMAIL=          # used by `pnpm --filter backend run admin:create`
```

## Implementation guidance

- **Package manager pinning**: `corepack enable && corepack prepare pnpm@9.15.0 --activate`. Commit the exact version in `packageManager` field; do not rely on global pnpm.
- **TypeScript project references**: do NOT use TS project references in Phase 0. They add complexity that pays off only when build times suffer; revisit at Phase 19. Each workspace just imports built `.d.ts`/source from siblings via pnpm workspace protocol.
- **Workspace dep version**: use `"workspace:*"` (e.g. `"@app/config": "workspace:*"`). pnpm rewrites this on publish, but we never publish — it just guarantees local resolution.
- **ESLint flat config** requires `"type": "module"` in `packages/config/eslint/package.json`. Use `.mjs` files where needed.
- **Tailwind 4** uses a CSS-first config (`@theme` directive in CSS). The preset in `packages/config/tailwind/` exports the CSS variable tokens; Phase 12 imports it in `frontend/src/styles/globals.css`.
- **Naming gotcha**: pnpm workspace names default to the directory name. `frontend/package.json` has `"name": "frontend"` (no `@app/` prefix). Only `packages/*` carry the `@app/` scope.
- **Docker on Windows**: docker-compose volume mounts use forward slashes. Test `docker compose up` from a Git Bash shell, not PowerShell, to avoid CRLF surprises.
- **Don't add Husky or commit hooks** in this phase. Pre-commit hooks slow Claude Code's iteration loop; CI is the enforcement point. Optional in Phase 22.

## Success criteria (verification commands)

Run from the repo root:

```bash
# Tooling versions
node --version            # v22.x.x
pnpm --version            # 9.x.x
docker --version

# Install
pnpm install --frozen-lockfile

# All scripts run, all pass (against empty workspaces)
pnpm lint
pnpm typecheck
pnpm test                 # vitest finds no tests; should exit 0 with --passWithNoTests
pnpm build                # turbo build; nothing to build yet; should exit 0

# Local infra
docker compose -f infrastructure/docker-compose.yml up -d
docker compose -f infrastructure/docker-compose.yml ps
# Expected: postgres (healthy), redis (healthy), mailcatcher (running)

# Inside each container
docker compose -f infrastructure/docker-compose.yml exec postgres pg_isready -U postgres
docker compose -f infrastructure/docker-compose.yml exec redis redis-cli ping  # PONG

# Smoke test ai-service standalone (does not need pnpm)
cd ai-service && python -m venv .venv && .venv/Scripts/activate && pip install -e . && uvicorn app.main:app --port 8000 &
curl -s http://localhost:8000/health     # {"status":"ok"}
kill %1
cd ..

# CI passes
gh workflow run ci.yml   # or simply push and watch Actions
```

## Anti-goals (do NOT do in this phase)

- Do not start writing the Prisma schema. That is Phase 1.
- Do not initialize the NestJS app. That is Phase 2.
- Do not initialize the Next.js app. That is Phase 12.
- Do not add Husky, lint-staged, commitlint, or any commit-time tooling. CI is enough.
- Do not add Sentry/OTel SDKs to dependencies. Phase 20 owns the SDK pins.
- Do not delete legacy code (`App.tsx`, `backend/`, `components/` etc.). Phase 23 (data migration) wants the old code as a reference. Just leave it alongside.
- Do not configure preview environments yet. Phase 22 owns that.

## Handoff to next phase

After this phase the repo:
- `pnpm install` succeeds with zero warnings.
- All `pnpm` scripts exit 0.
- `docker compose ... up -d` brings Postgres + Redis online.
- CI green on `main`.
- No application logic exists yet.

Phase 1 picks up here and writes the Prisma schema inside `backend/prisma/`, seeds initial reference data, and proves migrations apply against the dockerized Postgres.
