# Ustoz Yordamchisi

Teacher Assistant SaaS — AI-powered classroom tooling (gradebook, lesson planning,
content generation, ClassScribe transcripts, parent/student channels) targeted at
Uzbek-language K-12 educators. This repository is a Turborepo monorepo containing
the Next.js frontend, NestJS backend, FastAPI AI microservice, and a set of shared
TypeScript packages.

## Repository layout

```
frontend/            Next.js 15 app (initialized in Phase 12)
backend/             NestJS 10 API (initialized in Phase 2)
ai-service/          FastAPI microservice fronting Gemini (Phase 5)
packages/
  config/            Shared TS, ESLint, Prettier, Tailwind presets
  types/             Domain & API type definitions
  zod-schemas/       Shared Zod request/response schemas
  ui/                Shared UI primitives (shadcn/ui lands in Phase 12)
  observability/     pino logger + Sentry/OTel stubs
infrastructure/      docker-compose for local Postgres/Redis/MailHog
plan/                Phase-by-phase build plan (start at plan/README.md)
```

## Prerequisites

- Node.js **22 LTS** (see [`.nvmrc`](./.nvmrc))
- pnpm **9.15.0** — `corepack enable && corepack prepare pnpm@9.15.0 --activate`
- Docker + Docker Compose
- Python **3.12** (for `ai-service/`)

## Quickstart

```bash
# 1. Install JS dependencies
pnpm install

# 2. Configure environment
cp .env.example .env

# 3. Start local infra (Postgres, Redis, MailHog)
docker compose -f infrastructure/docker-compose.yml up -d

# 4. Apply migrations and seed
pnpm --filter backend run db:migrate:deploy
pnpm --filter backend run db:seed        # reference data + tenancy roots
pnpm --filter backend run db:seed:e2e    # named demo accounts
pnpm --filter backend run db:seed:demo   # classrooms, students, grades, library

# 5. Start every service
powershell -ExecutionPolicy Bypass -File scripts/dev-up.ps1   # Windows
```

`scripts/dev-up.ps1` starts Docker infra plus the three app processes and prints
the URLs. Prefer it over `pnpm dev` on Windows: the backend's dev task uses
`node --watch`, which restart-loops there, and the frontend's is pinned to port
3000.

| Service    | URL                            |
| ---------- | ------------------------------ |
| App        | http://localhost:3005          |
| API        | http://localhost:3001/api/v1   |
| API docs   | http://localhost:3001/api/v1/docs |
| AI service | http://localhost:8000/v1/health/live (docs need the internal token) |
| MailHog    | http://localhost:8025          |
| Postgres   | `localhost:54322`              |
| Redis      | `localhost:6379`               |

Demo logins (from `db:seed:e2e`) use password `Password123!`:
`teacher@ustoz.test` (TEACHER), `support@ustoz.test` (SUPPORT),
`superadmin@ustoz.test` (SUPERADMIN).

> The Next.js dev server compiles routes on first request, so the first visit to
> a page can take 20-40s. That is compilation, not a hang.

## Common scripts

| Command             | Purpose                                        |
| ------------------- | ---------------------------------------------- |
| `pnpm dev`          | Start every workspace's dev task via Turborepo |
| `pnpm build`        | Build all workspaces                           |
| `pnpm lint`         | ESLint across the monorepo                     |
| `pnpm typecheck`    | TypeScript `--noEmit` across the monorepo      |
| `pnpm test`         | Vitest / Supertest / Playwright as they land   |
| `pnpm format`       | Prettier write across the monorepo             |
| `pnpm data:cutover` | Run the rehearsed legacy-to-v2 cutover         |
| `pnpm dns:cutover`  | Show, verify, or switch Cloudflare launch DNS  |

## Deployment

Start with [`docs/runbook.md`](./docs/runbook.md). Use
[`docs/deployment-env.md`](./docs/deployment-env.md) to create staging and production environment
files and obtain provider credentials. The remaining files in [`docs/`](./docs/) are launch,
rollback, security, observability, and incident-response checklists.

## Build plan

The rebuild is broken into phases; see [`plan/README.md`](./plan/README.md) and
the per-phase docs in [`plan/`](./plan/). The current scaffold is delivered by
[`plan/phase-00-monorepo.md`](./plan/phase-00-monorepo.md).

## Notes

- `ai-service/` is intentionally **not** a pnpm workspace; it is a standalone
  Python project with its own `pyproject.toml`.
- Workspace dependencies use `workspace:*` and resolve via pnpm; nothing is ever
  published.
- No commit hooks are installed in this phase — CI is the enforcement point.
