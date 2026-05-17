# Teacher Assistant — Rebuild Plan

> A 27-phase rebuild of the Teacher Assistant SaaS, executable phase-by-phase in fresh Claude Code (Opus 4.7) sessions. Estimated calendar time: 4–6 weeks solo, 2–3 weeks small team. Estimated total token cost across all phases: ~1.8–2.6M output tokens (the heavy phases are Database, AI service, Gradebook API, Admin Backend, Content frontend, and Admin frontend).
>
> **Read first**: [`00-analysis.md`](./00-analysis.md), then [`01-architecture.md`](./01-architecture.md). Then start a fresh session and paste the "Context for fresh session" block from [`phase-00-monorepo.md`](./phase-00-monorepo.md).

---

## Documents

| File | Purpose |
|---|---|
| [`00-analysis.md`](./00-analysis.md) | Honest, file-cited audit of the legacy repo. Feature inventory, data model, API surface, integrations, real-time surfaces, i18n, auth, pain points, things to drop, hidden complexity. |
| [`01-architecture.md`](./01-architecture.md) | Target architecture, locked. Monorepo layout, Prisma schema sketch, REST conventions, module boundaries, AI contract, real-time, auth, frontend data layer, errors, observability, security, deployment, trade-offs accepted. |
| Phase files (`phase-XX-*.md`) | Self-contained execution plans per phase. |

---

## Phase summary

| # | Title | Token cost | Owner | Key deliverable |
|---|---|---|---|---|
| 0 | [Monorepo + Tooling](./phase-00-monorepo.md) | medium | platform | Turborepo, pnpm workspaces, shared packages, dev compose |
| 1 | [Database Schema](./phase-01-database.md) | large | backend | Prisma schema, initial migration, seed, encryption helpers |
| 2 | [NestJS Foundation](./phase-02-nestjs-foundation.md) | medium-large | backend | Bootstrap, exception filter, Zod pipe, health, Swagger |
| 3 | [Authentication & RBAC](./phase-03-auth.md) | large | backend | Argon2 + JWT + refresh rotation + Google OAuth + phone verify |
| 4 | [User API + Frontend Auth Skeleton](./phase-04-users-and-auth-frontend-skeleton.md) | medium | full-stack | `/users/me` + first Next.js + Auth.js wiring |
| 5 | [AI Microservice](./phase-05-ai-microservice.md) | large | ai | Python FastAPI + Gemini + cost tracking + retries |
| 6 | [Background Jobs (BullMQ)](./phase-06-background-jobs.md) | medium | backend | Queues, producers, processors, worker app |
| 7 | [Lesson / Resource / Presentation / Quiz / Syllabus API](./phase-07-content-api.md) | large | backend | Content domains + AI generation + library search |
| 8 | [Gradebook / Students / Interventions API](./phase-08-gradebook-api.md) | large | backend | Classroom + students + grades + attendance + risk + interventions |
| 9 | [Real-Time Infrastructure](./phase-09-realtime.md) | medium | backend | Socket.io + Redis adapter + rooms + presence |
| 10 | [ClassScribe Backend](./phase-10-classscribe.md) | large | backend + ai | Session lifecycle + consent + audio streaming + summarization |
| 11 | [File Storage + Notifications](./phase-11-files-and-notifications.md) | medium | backend | R2 signed URLs + Resend email + Eskiz SMS |
| 11b | [Admin Backend](./phase-11b-admin-backend.md) | large | backend | Granular permissions, immutable audit, impersonation, GDPR, streamed exports, feature flags |
| 12 | [Frontend Foundation](./phase-12-frontend-foundation.md) | large | frontend | Design system, shell, settings, i18n, error boundaries |
| 13 | [Frontend Data Layer](./phase-13-frontend-data-layer.md) | medium | frontend | OpenAPI codegen + TanStack Query patterns + toasts |
| 14 | [Dashboard / Nav / Command Palette](./phase-14-frontend-dashboard.md) | medium | frontend | Real `/dashboard`, palette, notifications drawer |
| 15 | [Content Pages](./phase-15-frontend-content.md) | large | frontend | Lesson / resource / presentation / quiz / library UI |
| 16 | [Gradebook / Classrooms / Interventions UI](./phase-16-frontend-gradebook.md) | large | frontend | Virtualized gradebook + attendance + interventions UI |
| 17 | [Real-Time Frontend (ClassScribe + LiveClass + Calendar)](./phase-17-frontend-realtime.md) | medium-large | frontend | Audio capture, transcript view, calendar with Google sync |
| 17b | [Admin Frontend](./phase-17b-admin-frontend.md) | large | frontend | Admin route group, command palette, virtualized tables, impersonation banner, real-time ops |
| 18 | [Marketing (SSG)](./phase-18-marketing.md) | medium | frontend | Lighthouse-95 marketing site, i18n, contact form |
| 19 | [Testing Pass](./phase-19-testing.md) | medium | platform | Coverage gates + 10 Playwright golden paths |
| 20 | [Observability](./phase-20-observability.md) | medium | platform | OTel + Sentry + pino + Grafana dashboards + alerts |
| 21 | [Security Hardening](./phase-21-security-hardening.md) | medium | platform | CSP, rate limits, OWASP regression tests, threat model |
| 22 | [CI/CD + Fly Deployment](./phase-22-cicd-deploy.md) | medium-large | platform | GH Actions + Docker + Fly blue-green + previews |
| 23 | [Data Migration](./phase-23-data-migration.md) | medium-large | platform | Legacy → new transforms, reconcile, bcrypt→argon2 on login |
| 24 | [Cutover + Launch](./phase-24-cutover-and-launch.md) | small-medium | ops | DNS flip, rollback path, 72h watch |

---

## Dependency graph

```
0 (Monorepo)
└─ 1 (DB — includes admin/RBAC tables, permission seed)
   └─ 2 (NestJS)
      └─ 3 (Auth — incl. PermissionGuard + impersonation token)
         ├─ 4 (Users + FE skeleton)
         └─ 5 (AI service)
            └─ 6 (Jobs)
               ├─ 7  (Content API) ─────────┐
               ├─ 8  (Gradebook API) ───────┤
               ├─ 9  (Realtime) ─┐          │
               │    └─ 10 (ClassScribe BE) ─┤
               ├─ 11 (Files + Notifications)│
               └─ 11b (Admin Backend) ──────┤
                                            ▼
                                  12 (FE foundation)
                                     └─ 13 (FE data layer)
                                        ├─ 14  (Dashboard)
                                        ├─ 15  (Content FE)
                                        ├─ 16  (Gradebook FE)
                                        ├─ 17  (Realtime FE)
                                        ├─ 17b (Admin Frontend)
                                        └─ 18  (Marketing)
                                              ▼
                              19 (Testing) → 20 (Observability) →
                              21 (Security) → 22 (CI/CD) →
                              23 (Migration) → 24 (Cutover)
```

Phases 7, 8, 11, 11b can run in parallel after Phase 6 (11b additionally requires 5 for AI cost endpoints and 9 for the admin Socket.io namespace). Phases 14–18 and 17b can run in parallel after Phase 13 (17b additionally requires 11b). Phases 19–22 should run sequentially.

---

## How to start a fresh phase

Open a new Claude Code (Opus 4.7) session. Copy the **entire "Context for fresh session" block** from the phase file, and the phase's "Goal" + "Deliverables" sections, into your first message. Append:

> Read `plan/01-architecture.md` for the sections referenced. Read `plan/00-analysis.md` only if specifically called for. Execute the deliverables, verify with the success-criteria commands, and report what changed.

Each phase is sized for one focused session. If you hit a non-trivial decision that isn't covered in the phase file, stop and update the phase file before proceeding — the file is the spec, not a suggestion.

---

## What to do if a phase fails mid-way

1. **Commit whatever you have** to a branch like `wip/phase-XX-half`.
2. **Identify the blocker**: did an assumption in the phase file turn out wrong? Did an external dependency change (Auth.js minor, NestJS minor)?
3. **Update the phase file** to reflect reality. Add a section "Notes from session of YYYY-MM-DD" if the spec needs an addendum, or edit in place if the spec is just wrong.
4. **Resume**, either in the same session (if context is intact) or a fresh one (re-paste the updated phase file). Skip the deliverables already completed; the success criteria are the verification.

Never push half-finished work to `main`. Phases are atomic against `main`.

---

## What is intentionally out of scope (architecture §17)

- Native mobile apps.
- Offline mode / service worker / installable PWA.
- School-level multi-tenancy beyond per-user.
- Payments (Click, Payme, Stripe). Env stubs are removed in Phase 0.
- Real-time co-editing of lesson plans.
- Browser push notifications.
- Lesson-plan or gradebook version history beyond `GradeChangeLog`.

Each of these is reachable post-launch with a new "Phase 25+" without rearchitecting the system. The admin panel (§14) explicitly anticipates these — the permission model has space for an `orgId` column, the `users:impersonate` permission supports SSO-issued admins, and `FeatureFlag` cohorts can target a future `Organization` entity without schema change.

---

## Token budget reality check

- Total phase doc weight (this directory): ~150 KB of markdown.
- Pasting one phase file into a fresh session costs ~30–50k input tokens.
- A heavy phase (Database, Gradebook API, Content FE) typically runs ~150–400k output tokens of code + tests + verification.
- A medium phase runs ~80–150k.
- A small phase runs ~30–80k.
- Plan total: **~3.5–5.5M output tokens** across all 27 phases. At ~$60–80 per 1M output (Opus 4.7), gross AI cost: ~$250–450 if you let Claude do most of the writing, plus your salary cost for review. Sonnet 4.6 for execution phases drops this to ~$80–150 total.

These numbers are rough. Skip them if they aren't actionable.

---

## Conventions everywhere in this plan

- File paths are clickable markdown links: `[backend/src/main.ts](../backend/src/main.ts)`.
- Code samples are illustrative, not authoritative — phase execution may refine them.
- "TODO" inside the plan means a future phase will fill it in; never an open question.
- "Anti-goals" sections are load-bearing. Skipping them causes scope creep.
- If a phase trade-off is uncomfortable, it's documented at the bottom of that phase under **Trade-offs**.

---

Good luck. Build something boring and proven, and ship it.
