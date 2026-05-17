# Master Planning Prompt — Teacher Assistant Rebuild

**How to use:**
1. Open a brand new Claude Code session in this repo (use Opus 4.7)
2. Copy everything between `--- PROMPT START ---` and `--- PROMPT END ---` below
3. Paste into the session
4. Claude will analyze the codebase and write all phase prompts to `plan/phase-XX-*.md`
5. Then start Phase 0 in another new session

---

--- PROMPT START ---

You are a principal engineer who has built large-scale SaaS systems at Google and Anthropic. Your task is to produce a complete, phase-by-phase rebuild plan for this repository. Treat this like a real architectural review — be opinionated, precise, and honest about trade-offs.

## Context

This repo is "Teacher Assistant" — an AI co-pilot for teachers (lesson planning, resource generation, gradebook, classroom tools, real-time class transcription, etc.). It was built rapidly with earlier Claude models without a strong architectural plan. The current state has organic problems: components split between `/components` and `/src/components`, mixed concerns, no clear module boundaries, partial backend.

The owner will rebuild this over 2-3 weeks using Claude Code (Opus 4.7), solo or small team.

## Scale targets (design for these, not more, not less)

- **Total users:** up to 100,000 over project lifetime
- **Average concurrent:** ~1,000 users
- **Peak concurrent (school hours):** 5,000–10,000 (assume teachers log in during similar windows)
- **LiveClassMode peak:** assume 1,000 concurrent WebSocket sessions
- **AI calls:** Gemini latency and cost will be the dominant bottleneck — design around it
- **Regions:** start single-region (closest to primary market), design for multi-region later

Do NOT over-engineer for FAANG scale. Do NOT under-engineer for hobby scale. This is a mid-scale SaaS — pick boring, proven solutions.

## Target Stack (locked — do not propose alternatives)

```
Monorepo:      Turborepo + pnpm workspaces
Frontend:      Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui
               TanStack Query v5 + Zustand + next-intl (i18n)
Backend:       NestJS 10 + TypeScript + Node 22 LTS
ORM:           Prisma (latest)
Database:      PostgreSQL 16 + Redis 7
AI Service:    Python 3.12 + FastAPI microservice (Gemini SDK)
Auth:          Auth.js v5 (NextAuth) for frontend + NestJS Passport JWT for API
               Google OAuth2 + email/password (Argon2id hashing)
Real-time:     Socket.io with Redis adapter (NestJS Gateway)
Validation:    Zod everywhere (shared types between FE/BE via @app/types pkg)
Testing:       Vitest (unit), Playwright (e2e), Supertest (API integration)
Deploy:        Docker + Fly.io (multi-region ready, start single-region)
Observability: OpenTelemetry → Grafana Cloud (free tier)
                Sentry for error tracking
CI/CD:         GitHub Actions
Package mgr:   pnpm 9
Background jobs: BullMQ (Redis-backed) for AI tasks, email, exports
File storage:  Cloudflare R2 (S3-compatible, no egress fees) for resources/exports
Email:         Resend (transactional)
```

## Why this stack (rationale to preserve in architecture doc)

- **NestJS over Hono/Express:** Opinionated structure prevents codebase decay. Hireable. Built-in DI, modules, guards, interceptors map directly to clean architecture. Claude Code is exceptional at NestJS.
- **Prisma over Drizzle:** Better DX, better tooling, better Claude familiarity, sufficient performance at this scale.
- **Socket.io over native WS:** Battle-tested horizontal scaling via Redis adapter — required for peak load.
- **Node 22 LTS over Bun:** Boring and bulletproof. Production-grade.
- **BullMQ for jobs:** AI generation can take 5-30s. Don't block HTTP requests — queue and stream results back.
- **Auth.js (frontend) + Passport JWT (backend):** Standard pattern. Auth.js handles Google OAuth flow on Next.js side, exchanges for backend JWT. Refresh token rotation.

## Your Tasks (execute in order)

### Step 1 — Deep analysis (output: `plan/00-analysis.md`)

Analyze the current repo exhaustively. Use Glob/Grep/Read aggressively, spawn Explore subagents if needed. Produce:

1. **Feature inventory** — every user-facing feature, mapped to current files
2. **Data model inventory** — every entity (User, Lesson, Student, Grade, etc.), inferred from backend models AND frontend types
3. **API surface inventory** — every endpoint, with method/path/purpose
4. **External integrations** — Gemini, Google OAuth, any others
5. **Real-time surfaces** — WebSocket/SSE usage, ClassScribe streaming, LiveClassMode
6. **i18n state** — languages supported, translation files location
7. **Auth model** — current auth flow, token handling, OAuth providers
8. **Pain points** — concrete architectural problems (duplicate component dirs, missing tests, tangled state, etc.)
9. **Things to drop** — features/code that should NOT be carried forward
10. **Hidden complexity** — things that look simple but aren't (consent flows, real-time sync, etc.)

Be specific. Cite file paths with line numbers. No hand-waving.

### Step 2 — Architecture document (output: `plan/01-architecture.md`)

Design the target architecture in detail:

1. **Monorepo layout** — exact directory tree with purpose of each package
2. **Database schema** — full Drizzle schema sketch (tables, columns, types, indexes, foreign keys)
3. **API design** — RESTful conventions, versioning, error format, pagination, auth header strategy
4. **Module boundaries** — which features are independent modules, which share code
5. **Shared packages** — `@app/types`, `@app/db`, `@app/ui`, `@app/config`, etc.
6. **AI service contract** — exact HTTP interface between Hono backend and Python FastAPI
7. **Real-time architecture** — WebSocket connection model, room/session semantics, Redis pub-sub
8. **Auth architecture** — Lucia session model, OAuth flow, role/permission model
9. **Frontend data layer** — TanStack Query patterns, optimistic updates, cache invalidation rules
10. **Error handling strategy** — backend error taxonomy, frontend error boundaries, user-facing messaging
11. **Observability** — what gets traced, what gets logged, what gets measured
12. **Security baseline** — CSRF, rate limiting, input validation, secret management, OWASP top 10 coverage
13. **Deployment topology** — Fly.io regions, services, scaling rules

### Step 3 — Phase-by-phase plan (output: `plan/phase-XX-name.md` for each phase)

Break the rebuild into phases. Each phase must be:

- **Self-contained** — executable in a fresh Claude Code session with no prior context
- **Verifiable** — has explicit success criteria the user can run
- **Sized to fit one session** — roughly 1-3 hours of work, not "build the whole frontend"
- **Sequential** — clear dependencies on prior phases

Suggested phase breakdown (adjust as you see fit):

- **Phase 0** — Monorepo + tooling (Turborepo, pnpm workspaces, ESLint, Prettier, TS configs, Docker Compose for Postgres+Redis, env management, shared `@app/types`, `@app/config`, `@app/zod-schemas` packages)
- **Phase 1** — Database schema (Prisma schema, migrations, seed data, indexes designed for query patterns, soft-delete strategy)
- **Phase 2** — NestJS backend foundation (app skeleton, modules, exception filters, global validation pipe, logging interceptor, request-id middleware, health checks, Swagger/OpenAPI generation, rate limiting via @nestjs/throttler)
- **Phase 3** — Auth (Passport JWT strategy, Google OAuth strategy, refresh token rotation, Argon2id password hashing, session model in Redis, RBAC guards with roles: TEACHER/ADMIN/STUDENT)
- **Phase 4** — User/profile/settings API + Auth.js wiring on frontend (skeleton only)
- **Phase 5** — AI microservice (Python FastAPI + Gemini SDK, streaming SSE responses, retries, cost tracking, prompt versioning, internal-only mTLS or shared-secret auth between NestJS↔FastAPI)
- **Phase 6** — Background jobs infrastructure (BullMQ setup, job processors, dead-letter queue, observability hooks)
- **Phase 7** — Lesson/Syllabus/Resource API (CRUD + AI generation endpoints that enqueue BullMQ jobs and stream results back)
- **Phase 8** — Gradebook/Student/Assessment API
- **Phase 9** — Real-time infrastructure (NestJS Socket.io Gateway + Redis adapter, room/namespace model, auth handshake, presence tracking)
- **Phase 10** — ClassScribe + LiveClassMode backend (consent flow, audio chunk handling, transcription pipeline, session lifecycle)
- **Phase 11** — File storage (Cloudflare R2 integration, signed upload URLs, virus scanning hook, file lifecycle)
- **Phase 12** — Frontend foundation (Next.js 15 app, design system import, Tailwind config, theme tokens, shadcn/ui setup, layout shells, i18n via next-intl, error boundaries, Auth.js integration)
- **Phase 13** — Frontend data layer (TanStack Query setup, API client with auto-typed routes from OpenAPI, optimistic update patterns, error toast system)
- **Phase 14** — Frontend dashboard + navigation + settings pages
- **Phase 15** — Frontend lesson/resource/syllabus pages
- **Phase 16** — Frontend gradebook/students/assessments
- **Phase 17** — Frontend real-time features (ClassScribe widget with consent modal, LiveClassMode UI, Socket.io client with reconnection)
- **Phase 18** — Marketing pages (port from existing, but rewrite with proper SSG)
- **Phase 19** — Testing pass (unit, API integration with Supertest, e2e with Playwright, coverage gates)
- **Phase 20** — Observability (OpenTelemetry traces, Sentry, structured logging with pino, Grafana Cloud dashboards, alerting rules)
- **Phase 21** — Security hardening (Helmet, CORS, CSRF, rate limit tuning, secret scanning, dependency audit, OWASP review)
- **Phase 22** — CI/CD + deployment (GitHub Actions workflows, Docker multi-stage builds, Fly.io deploy configs, preview environments per PR, blue-green deploy)
- **Phase 23** — Data migration from old system (export from current Postgres, transform to new schema, import, dual-write fallback for cutover)
- **Phase 24** — Cutover plan + post-launch checklist (DNS, monitoring during cutover, rollback plan, beta user comms)

For **each phase file**, write the following sections:

```markdown
# Phase N — <Name>

## Prerequisites
- Phases completed: ...
- Required env vars: ...
- Required services running: ...

## Context for fresh session
<Paste this whole section into a new Claude Code session. Includes: stack reminder, current monorepo state, what was built in previous phases, what this phase delivers.>

## Goal
<One-paragraph crisp goal>

## Deliverables (checklist)
- [ ] File: `apps/api/src/...` with <purpose>
- [ ] File: ...
- [ ] Test: ...
- [ ] Documentation: ...

## Implementation guidance
<Specific patterns to follow, gotchas to avoid, code style requirements. Reference architecture doc sections.>

## Success criteria (verification commands)
\`\`\`bash
pnpm test --filter=@app/api
curl http://localhost:3001/health
# Expected output: ...
\`\`\`

## Anti-goals (do NOT do in this phase)
- Do not touch frontend
- Do not add features beyond this scope
- ...

## Handoff to next phase
<What state the repo should be in. What the next phase will assume.>
```

### Step 4 — Index file (output: `plan/README.md`)

Write a top-level index that:
- Lists every phase with one-line summary
- Shows the dependency graph
- Provides the exact "copy this into a new session" instructions
- Documents recovery if a phase fails midway

## Output rules

- Create the `plan/` directory at repo root
- Write all files there
- Do NOT modify any existing code during planning — this is a plan-only task
- Use clickable file path links in markdown: `[file](path/to/file.ts)`
- Be specific. "Add proper error handling" is useless. "Implement Hono ErrorBoundary middleware that catches thrown HTTPException and returns `{error: {code, message, details}}` per RFC 7807" is useful.
- If you spot something genuinely worse in the proposed architecture vs current code, flag it in `plan/01-architecture.md` under "Trade-offs accepted"
- Cite real package versions where it matters (e.g., Next.js 15.x, Hono 4.x, Drizzle latest)
- For each phase, estimate token cost honestly (rough order: small/medium/large)

## What "senior Google + Anthropic engineer" means here

- You write the doc you'd want to inherit, not the doc you'd want to write
- You name specific failure modes, not generic risks
- You make architectural decisions explicit with stated trade-offs
- You don't hide complexity — you surface it early
- You assume the reader is smart but doesn't have your context
- You optimize for the next engineer's debugging time, not your writing time
- You cite. You diagram (ASCII is fine). You version. You test.

Begin Step 1 now. Use TodoWrite to track your progress through the 4 steps. Spawn Explore subagents for the analysis phase to keep your main context clean.

--- PROMPT END ---

---

## After Claude finishes the plan

You'll have:

```
plan/
├── README.md              ← index + how to use
├── 00-analysis.md         ← what we have today
├── 01-architecture.md     ← what we're building
├── phase-00-monorepo-setup.md
├── phase-01-database-schema.md
├── phase-02-backend-foundation.md
├── ...
└── phase-19-migration-cutover.md
```

## Workflow per phase

For each phase:

1. Open a **new** Claude Code session (clean context = cheaper + more reliable)
2. Open `plan/phase-XX-name.md`
3. Copy the entire file content
4. Paste into Claude Code with this preamble:

> Execute this phase of our rebuild plan. Follow the deliverables checklist exactly. Run the success criteria commands at the end and report results. Update `tasks/todo.md` and `tasks/lessons.md` per CLAUDE.md workflow rules.
>
> [paste phase content]

5. When phase finishes, verify yourself:
   - Run the success criteria commands
   - Skim the diff
   - Commit with phase name in message: `feat(phase-03): auth + lucia + google oauth`
6. Move to next phase in fresh session

## Cost discipline

- Use **Sonnet 4.6** for phase execution (cheaper, faster, more than enough for well-scoped phases)
- Use **Opus 4.7** only for: the master plan above, architecture reviews, debugging deep issues
- Keep phases small enough that context stays under 50% — if a phase hits 70%+ context, stop and split it

## If a phase derails

- Stop. Don't push through.
- Open a fresh session.
- Paste: the phase file + a description of what went wrong + the diff so far
- Ask Claude to either fix forward or revert and re-approach
- Update `plan/phase-XX-*.md` if the original plan had a flaw
- Update `tasks/lessons.md` with what you learned

## Honest expectations

- **Realistic timeline:** 4-6 weeks solo with Claude Code, not 2-3. The 24-phase plan reflects reality. If anyone tells you a full SaaS rebuild with real-time + AI + auth + payments-ready architecture takes 2 weeks, they're lying or building a toy.
- **What 2-3 weeks gets you:** Phases 0-11 (full backend + AI service + real-time infra). Usable API, no UI.
- **Token budget:** Expect $300-$800 in Claude API costs across the whole rebuild if you discipline yourself to Sonnet 4.6 for execution and Opus 4.7 only for architecture/planning/hard debugging.
- **The biggest token sinks** will be Phases 12-17 (frontend) and Phase 19 (testing pass).
- **Failure rate:** Expect 2-4 phases to fail first attempt and need replanning. Build that into your mental timeline.
- **Scope creep is the killer.** Every "while we're at it, let's also..." costs you a day. Resist.
- **Don't ship until Phase 22.** Resist the urge to deploy half-finished features. The point of this rebuild is to NOT repeat the original sin.
