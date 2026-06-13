# Ustoz Yordamchisi — System Design Document

> **Ustoz Yordamchisi** (Uzbek: *"Teacher's Assistant"*) is an AI-powered teaching platform for
> Uzbek-language K-12 educators. It combines a lesson/content copilot, a gradebook, student-risk
> analytics, live-class transcription (**ClassScribe**), and parent/student communication into a
> single workspace.

| | |
|---|---|
| **Status** | Living document — reflects the implemented state of `main` |
| **Last reviewed** | 2026-06-06 |
| **Repository** | Turborepo monorepo (`pnpm` workspaces) |
| **Audience** | Engineers, reviewers, operators, and new contributors |
| **Companion docs** | [plan/01-architecture.md](plan/01-architecture.md) (target architecture), [plan/00-analysis.md](plan/00-analysis.md) (legacy-system analysis), [docs/threat-model.md](docs/threat-model.md), [docs/runbook.md](docs/runbook.md) |

---

## Table of Contents

1. [Purpose & Scope](#1-purpose--scope)
2. [Background & Motivation](#2-background--motivation)
3. [Goals & Non-Goals](#3-goals--non-goals)
4. [Product Overview](#4-product-overview)
5. [Architecture Overview](#5-architecture-overview)
6. [Technology Stack](#6-technology-stack)
7. [Repository Layout](#7-repository-layout)
8. [Component Design](#8-component-design)
   - [8.1 Frontend (Next.js)](#81-frontend--nextjs)
   - [8.2 Backend (NestJS)](#82-backend--nestjs)
   - [8.3 AI Service (FastAPI)](#83-ai-service--fastapi)
   - [8.4 Shared Packages](#84-shared-packages)
9. [Data Model](#9-data-model)
10. [API Design & Conventions](#10-api-design--conventions)
11. [Authentication & Authorization](#11-authentication--authorization)
12. [Real-Time Architecture](#12-real-time-architecture)
13. [Background Jobs & Async Processing](#13-background-jobs--async-processing)
14. [AI Integration & Prompt Engineering](#14-ai-integration--prompt-engineering)
15. [Design System & UI/UX](#15-design-system--uiux)
16. [Internationalization](#16-internationalization)
17. [Security](#17-security)
18. [Observability](#18-observability)
19. [Infrastructure & Deployment](#19-infrastructure--deployment)
20. [Testing Strategy](#20-testing-strategy)
21. [Data Migration & Cutover](#21-data-migration--cutover)
22. [Key Design Decisions (ADR Summary)](#22-key-design-decisions-adr-summary)
23. [Performance & Scalability](#23-performance--scalability)
24. [Future Work & Roadmap](#24-future-work--roadmap)
25. [Glossary](#25-glossary)

---

## 1. Purpose & Scope

This document describes the **architecture and design** of Ustoz Yordamchisi: what the system is,
how it is decomposed into services, how those services communicate, how data flows, and the
rationale behind the major technical decisions.

It is a *design* document, not an API reference or a runbook. Where exhaustive detail lives
elsewhere — the OpenAPI spec, the per-phase build plan in [plan/](plan/), or the operational
runbooks in [docs/](docs/) — this document links to it rather than duplicating it.

**In scope:** system decomposition, service responsibilities, the data model, cross-cutting
concerns (auth, real-time, jobs, AI, security, observability), the design system, and deployment
topology.

**Out of scope:** line-by-line API contracts (see Swagger / `@app/types`), individual feature
specs (see [plan/](plan/)), and day-to-day operational procedures (see [docs/runbook.md](docs/runbook.md)).

---

## 2. Background & Motivation

The current system is a **ground-up rebuild** of a legacy product. The legacy app (analyzed in
[plan/00-analysis.md](plan/00-analysis.md)) was a rapidly-grown Vite/React SPA backed by a single
FastAPI monolith and a Node/Express proxy whose only job was to hide the Gemini API key and relay a
streaming WebSocket session. The legacy system had three structural problems that motivated the
rebuild:

1. **AI calls ran synchronously inside HTTP request handlers** — no queue, no Redis, no background
   jobs. This was the dominant latency and scaling risk.
2. **Three uncoordinated Gemini integration paths** (structured backend calls, free-form proxy
   calls, and an injected WebSocket interceptor) with overlapping responsibilities.
3. **A ~16.5 KLOC frontend with scattered state and no test coverage**, mid-migration between
   directory layouts.

The rebuild keeps the *product* (≈18 user-facing features) but re-platforms it onto a typed,
queue-backed, observable, and testable architecture. The build is sequenced into phases
(`phase-00` through `phase-24`), each documented under [plan/](plan/) and each referring back to the
locked target architecture in [plan/01-architecture.md](plan/01-architecture.md).

> **Note on the plan vs. the code.** The original brief mentioned alternatives (Drizzle, Lucia,
> Hono) that were never adopted; the locked stack is Prisma + Auth.js v5/Passport JWT + NestJS.
> Where the as-built code has moved ahead of the plan docs (e.g. NestJS **11** rather than the
> documented 10, and **Zod-first** request validation rather than class-validator), this document
> describes the as-built state and is authoritative.

---

## 3. Goals & Non-Goals

### Goals

- **AI-first teacher productivity.** Lesson plans, resources, presentations, quizzes, rubrics,
  parent messages, and class/student analytics generated by an LLM, in the teacher's language.
- **Latency-tolerant generation.** Move every LLM call off the request path and onto a queue;
  stream partial results back to the UI; survive provider rate-limits and timeouts.
- **Uzbek-first, trilingual.** First-class support for Uzbek, Russian, and English — in the UI
  *and* in generated content.
- **Operable from day one.** Structured logs, distributed tracing, error tracking, health probes,
  feature flags, and a full admin console with audit trails.
- **Secure by default.** RBAC, refresh-token rotation with replay detection, CSRF protection,
  rate limiting, strict CSP, and an auditable impersonation path for support.
- **Type-safe end to end.** Shared types and Zod schemas flow from the database through the API to
  the browser.
- **Testable & CI-gated.** Unit, integration, E2E, and accessibility tests with coverage gates
  enforced in CI.

### Non-Goals

- **Not multi-tenant in the SaaS sense.** There is no organization/tenant column in the schema; the
  unit of isolation is the user (teacher). A teacher owns their classrooms, students, and content.
- **Not a Student Information System (SIS).** It integrates with the local **eMaktab** system and
  Google Classroom/Calendar rather than replacing them.
- **Not offline-first.** The app degrades gracefully (polling fallbacks when sockets drop) but
  assumes connectivity.
- **No self-hosted model serving.** All generation is fronted by Google Gemini via a dedicated
  service; we do not run our own inference.

---

## 4. Product Overview

### 4.1 Personas & Roles

Roles are modelled as a Prisma enum and enforced by RBAC (see [§11](#11-authentication--authorization)):

| Role | Description |
|---|---|
| `TEACHER` | Primary user — owns classrooms, content, gradebook, and AI tools. |
| `STUDENT` | Limited access to their own data and shared materials. |
| `SUPPORT` | Read-mostly support staff; can impersonate teachers/students with an audit trail. |
| `OPS` | Operations — queue/DB/cache dashboards, system health. |
| `PRODUCT_VIEWER` | Read-only analytics/usage access. |
| `SECURITY` | Audit log and security-event access. |
| `ADMIN` / `SUPERADMIN` | Full administrative control, feature flags, GDPR/DSAR, RBAC management. |

### 4.2 Key Feature Areas

- **AI Lesson Copilot** — generate, refine, and export lesson plans (PDF/DOCX), streamed
  token-by-token.
- **Content Studio** — resources/worksheets, presentations, and quizzes, all AI-assisted.
- **Library** — saved artefacts with full-text search, tags, and favorites.
- **Gradebook & Roster** — classrooms, enrollments, grade categories, assignments, grades (with a
  change log), and attendance.
- **Student Success** — student notes, learning standards & mastery, **risk scoring**, structured
  **interventions**, and learning goals.
- **ClassScribe** — live class transcription with consent tracking, bookmarks, and AI-generated
  teacher/student summaries.
- **Calendar** — academic calendar with Google Calendar sync.
- **Community** — posts, comments, votes, and saved posts (feature-flagged).
- **Notifications** — email (Resend), SMS (Eskiz), and in-app notifications with per-user
  preferences.
- **Admin Console** — user management, audit, permissions, feature flags, AI usage/cost, content
  moderation, ops dashboards, GDPR/DSAR, and impersonation.
- **Marketing site** — public landing/features/pricing/about/contact pages.

---

## 5. Architecture Overview

The system is a **four-tier, three-service** architecture: a Next.js web client, a NestJS API
gateway, a Python AI microservice, and a shared data tier (PostgreSQL + Redis + object storage).

### 5.1 System Context

```mermaid
graph TB
    subgraph Clients
        Browser["Web Browser<br/>(teachers, students, admins)"]
    end

    subgraph "Edge / CDN"
        CF["Cloudflare<br/>DNS · Turnstile · R2"]
    end

    subgraph "Application Tier (Fly.io)"
        FE["Frontend<br/>Next.js 15 (App Router)"]
        BE["Backend API<br/>NestJS 11 (Fastify)"]
        WK["Worker(s)<br/>NestJS + BullMQ"]
        AI["AI Service<br/>FastAPI (Python 3.12)"]
    end

    subgraph "Data Tier"
        PG[("PostgreSQL 16<br/>Prisma")]
        RD[("Redis 7<br/>cache · queues · sessions · pub/sub")]
        R2[("Cloudflare R2<br/>file storage")]
    end

    subgraph "External"
        GEM["Google Gemini API"]
        RES["Resend (email)"]
        ESK["Eskiz (SMS)"]
        GOO["Google OAuth / Calendar"]
        EMK["eMaktab"]
    end

    Browser --> CF --> FE
    FE -->|"REST /api/v1 + WebSocket"| BE
    BE --> PG
    BE --> RD
    BE --> R2
    BE -->|"signed HTTP + SSE"| AI
    WK --> PG
    WK --> RD
    WK -->|"signed HTTP"| AI
    AI --> GEM
    BE --> RES
    BE --> ESK
    BE --> GOO
    BE --> EMK
    FE -.->|"NextAuth session"| BE
```

### 5.2 Request Flows

**Synchronous read (e.g. list lessons):**
Browser → Next.js (RSC or client component) → `openapi-fetch` client (Bearer token injected) →
NestJS `/api/v1/...` → Prisma → PostgreSQL → JSON envelope → TanStack Query cache → UI.

**Asynchronous AI generation (e.g. generate a lesson plan):**

```mermaid
sequenceDiagram
    participant UI as Frontend
    participant API as Backend (API)
    participant Q as Redis / BullMQ
    participant WK as Worker
    participant AI as AI Service
    participant GEM as Gemini

    UI->>API: POST /api/v1/lessons/generate
    API->>Q: enqueue ai-generation job
    API-->>UI: 202 { jobId }
    UI->>API: subscribe /jobs socket namespace
    WK->>Q: dequeue job
    WK->>AI: POST /v1/lesson-plan (x-internal-token)
    AI->>GEM: generate (retry/backoff)
    GEM-->>AI: content + token usage
    AI-->>WK: { data, meta(cost,tokens,model) }
    WK->>API: persist LessonPlan + AiUsageEvent
    WK-->>UI: job:update (via Socket.IO + Redis adapter)
    UI->>API: GET /api/v1/lessons/{id}
```

The key architectural principle: **no LLM call ever blocks an HTTP request thread**. Generation is
enqueued, processed by a worker, and pushed back over WebSockets, with a polling fallback if the
socket is down.

### 5.3 Process Topology

The backend has a single codebase but **two run modes**, selected by the `WORKER_MODE` env var
(see [backend/src/main.ts](backend/src/main.ts) and the `main.http.bootstrap` / `main.worker.bootstrap`
entrypoints):

- **HTTP mode** — serves the REST API and WebSocket gateways; enqueues jobs but does not consume
  them.
- **Worker mode** — registers BullMQ processors and consumes jobs.
- **Both** — used in development and tests so queue behavior is observable in-process.

This lets HTTP and worker tiers scale independently in production while keeping a single deployable
artifact.

---

## 6. Technology Stack

```
Monorepo:        Turborepo 2.x + pnpm 9 workspaces (Node 22 LTS)
Frontend:        Next.js 15 (App Router) + React 19 + TypeScript 5.6
                 Tailwind CSS 4 + shadcn/ui + TanStack Query v5 + Zustand 5
                 next-intl 4 + Framer Motion + Socket.IO client + NextAuth v5
Backend (API):   NestJS 11 (Fastify adapter) + TypeScript + Node 22
AI service:      Python 3.12 + FastAPI + google-genai SDK + uvicorn
Database:        PostgreSQL 16 + Prisma 6 (fullTextSearch preview)
Cache/queue:     Redis 7 (cache, sessions, rate-limit, BullMQ, Socket.IO adapter)
Real-time:       Socket.IO 4 + @socket.io/redis-adapter
Background:      BullMQ 5 (Redis-backed)
Auth:            NextAuth v5 (frontend) + Passport JWT (backend) + Argon2id + Google OAuth
Validation:      Zod 3 (shared schemas in @app/zod-schemas) + ZodValidationPipe
Storage:         Cloudflare R2 (S3-compatible, via @aws-sdk/client-s3)
Email / SMS:     Resend / Eskiz
Errors / traces: Sentry + OpenTelemetry → Grafana Cloud (Tempo + Loki + Mimir)
Logging:         pino (backend) / structlog (ai-service) — structured JSON
Bot protection:  Cloudflare Turnstile
Analytics:       Plausible
Testing:         Vitest, Playwright, axe-core, Supertest, pytest
Deploy:          Docker + Fly.io (single-region first, multi-region ready)
CI/CD:           GitHub Actions
```

Version pins are authoritative in [package.json](package.json), [backend/package.json](backend/package.json),
[frontend/package.json](frontend/package.json), and [ai-service/pyproject.toml](ai-service/pyproject.toml).

---

## 7. Repository Layout

```
ustoz-yordamchisi/
├── frontend/                 Next.js 15 web app (deployable → Fly.io)
├── backend/                  NestJS 11 API + worker (deployable → Fly.io)
│   └── prisma/               schema.prisma, migrations/, seed.ts, seed-e2e.ts
├── ai-service/               FastAPI microservice (deployable → Fly.io); NOT a pnpm workspace
├── packages/
│   ├── config/               shared TS / ESLint / Prettier / Tailwind presets
│   ├── types/                shared domain & OpenAPI-derived API types (@app/types)
│   ├── zod-schemas/          shared Zod request/response schemas (@app/zod-schemas)
│   ├── ui/                   design system: shadcn/ui primitives + tokens (@app/ui)
│   ├── i18n/                 shared i18n utilities (@app/i18n)
│   └── observability/        pino + Sentry + OpenTelemetry helpers (@app/observability)
├── e2e/                      cross-service Playwright suites
├── infrastructure/           docker-compose for local Postgres/Redis/MailHog + Grafana, R2
├── scripts/                  codegen, data-migration, DNS cutover, security audit
├── docs/                     runbooks, deployment, security, rollback, incident response
├── plan/                     phase-by-phase build plan + target architecture
├── project-documentation/    product surveys (en/ru/uz), analytics, frontend summary
├── turbo.json                Turborepo task graph
├── pnpm-workspace.yaml        workspace globs
└── README.md
```

Workspace dependencies use `workspace:*` and resolve via pnpm; nothing is published. The
`ai-service/` is intentionally **not** a pnpm workspace — it is a standalone Python project with its
own `pyproject.toml`.

---

## 8. Component Design

### 8.1 Frontend — Next.js

**Source:** [frontend/](frontend/) · **Framework:** Next.js 15 (App Router) + React 19.

#### Routing

The App Router is organized into route groups under `frontend/src/app/`:

| Group | Purpose |
|---|---|
| `(marketing)` | Public landing, features, pricing, about, contact. |
| `(auth)` | Login, register, forgot/reset password, OAuth callback. |
| `(onboarding)` | First-run teacher wizard; gated in `(app)` layout until completed. |
| `(app)` | Authenticated workspace: dashboard, lessons, resources, presentations, quizzes, library, calendar, live-class, classrooms (roster/gradebook/syllabus/attendance/interventions), students, gradebook, settings. |
| `(admin)` | Admin console: overview, users, audit, permissions, flags, AI usage, content, ops (queues/db/cache), GDPR. |
| `api/auth/[...nextauth]` | NextAuth v5 route handler. |

Each group has its own `layout.tsx` (auth gates), `error.tsx` boundaries, and a root
`global-error.tsx`.

#### Data Layer

- **Isomorphic API client** (`frontend/src/lib/api/client.ts`): `openapi-fetch` bound to
  `@app/types`, with a middleware stack:
  - **Auth** — injects the Bearer token from the NextAuth session (or an impersonation token).
  - **Refresh** — transparently rotates the access token ahead of expiry, de-duping concurrent
    refreshes via an in-flight map (`frontend/src/lib/auth-refresh.ts`); on 401 it retries once.
  - **Telemetry** — captures request id, timing, and status; pushes Sentry breadcrumbs.
  - **Error normalization** — parses the canonical error envelope into an `ApiError`.
- **TanStack Query v5** — a central query-key factory (`lib/query/keys.ts`) plus per-feature hooks
  under `features/<domain>/hooks/`. Mutations use optimistic updates with rollback; cursor-based
  infinite queries drive paginated lists.
- **Draft management** — editors use `useEntityDraft` (`features/_shared/`) to hold a local working
  copy so background refetches and socket pushes never clobber unsaved edits.

#### Auth

NextAuth v5 with a JWT session strategy (token in an encrypted, httpOnly cookie — never
localStorage). Providers: Credentials (email/password), Phone (OTP), and Google OAuth. The JWT
callback rotates the backend access token before expiry and surfaces a `RefreshFailed` error that
the `(app)` layout uses to force re-authentication.

#### Real-time

A shared `useNamespaceSocket` hook mints a short-lived, scoped socket token
(`POST /auth/socket-token`) and manages connect/disconnect/error lifecycles. Two providers wrap the
app: `JobsSocketProvider` (`/jobs` namespace → updates the job cache) and
`NotificationsSocketProvider` (`/notifications`). ClassScribe uses a `/scribe` namespace. Each has a
React Query polling fallback if the socket drops.

#### State, Components & Config

- **Zustand** (`stores/ui-store.ts`) for UI-only state (theme, accent, sidebar, command palette);
  theme/accent debounce-sync to the server.
- **Components** under `components/` (app-shell, command palette, theme, onboarding, marketing) and
  **vertical-slice features** under `features/<domain>/`.
- **Feature flags** (`config/feature-flags.ts`) and **navigation** (`config/navigation.ts`) gate
  surfaces declaratively.
- Security headers, standalone output, `next-intl` plugin, and Sentry are wired in
  [frontend/next.config.ts](frontend/next.config.ts).

### 8.2 Backend — NestJS

**Source:** [backend/](backend/) · **Framework:** NestJS 11 on the **Fastify** adapter.

The backend is a modular monolith. Cross-cutting concerns live under `backend/src/common/`
(guards, filters, interceptors, pipes, middleware, RBAC, throttler, logger, security), and feature
domains live under `backend/src/modules/`.

#### Feature Modules

| Module | Responsibility |
|---|---|
| `auth` | JWT + refresh-token rotation, Google OAuth, phone verification, sessions, CSRF; separate `MobileAuthController` for bearer-only clients. |
| `users` | Profile, preferences, deactivation/deletion. |
| `classrooms` / `students` / `grades` / `attendance` | Roster, enrollment, grades (+ change log), attendance. |
| `lessons` / `resources` / `presentations` / `quizzes` | AI-assisted content CRUD, refinement, export. |
| `library` | Saved content with PostgreSQL full-text search, tags, favorites. |
| `syllabus` / `calendar` / `interventions` | Curriculum, academic calendar, student interventions. |
| `class-scribe` | Live-class sessions, transcript capture, AI summaries. |
| `ai-gateway` | Signed HTTP client to the FastAPI AI service (streaming + error translation). |
| `files` | Upload/download via R2 (presigned URLs), async virus scan. |
| `integrations` | Google Calendar / Google Drive / eMaktab sync. |
| `notifications` | Email (Resend), SMS (Eskiz), in-app; preference management; webhook ingestion. |
| `exports` | CSV/XLSX data exports (async). |
| `jobs` | BullMQ producers/processors; queue orchestration and telemetry. |
| `realtime` | Socket.IO gateways + presence + per-user socket throttling. |
| `admin/*` | Users, impersonation, audit, permissions, flags, support, content, ops, dashboard, AI ops, GDPR, exports. |
| `health` | Liveness/readiness probes (DB + Redis checks). |

#### Conventions

- **Global prefix** `api/v1` (health endpoints excluded). Swagger at `/api/v1/docs`, disabled in
  production.
- **Validation** is Zod-based: a `ZodValidationPipe` validates against schemas imported from
  `@app/zod-schemas` (subpath imports only — see [§16](#16-internationalization) note in memory and
  package docs).
- **Pagination** is cursor-based with a `nextCursor` in the response envelope.
- **Errors** flow through a global `HttpExceptionFilter` into a canonical envelope
  (`{ status, code, message, details }`) with stable error codes.
- Every request carries an `x-request-id` (ULID), propagated to logs, errors, and the AI service.

### 8.3 AI Service — FastAPI

**Source:** [ai-service/](ai-service/) · **Framework:** FastAPI on Python 3.12, served by uvicorn.

A stateless microservice that fronts **Google Gemini** (`google-genai` SDK). It is the *only*
component that talks to Gemini, eliminating the legacy system's three uncoordinated paths.

#### Endpoints (prefix `/v1`)

| Endpoint | Status | Purpose |
|---|---|---|
| `POST /v1/lesson-plan` | Active | Generate a structured lesson plan (JSON mode). |
| `POST /v1/lesson-plan/stream` | Active | Token-by-token generation over **SSE**. |
| `POST /v1/chat` | Active | Grounded Q&A over a lesson plan + live transcript. |
| `POST /v1/transcription/{start,chunk,end}` | Active | ClassScribe audio-chunk transcription session. |
| `POST /v1/summary/{teacher,student}` | Active | Audience-specific transcript summaries. |
| `POST /v1/usage/estimate` | Active | Pre-call token/cost estimate. |
| `GET /v1/health{,/live,/ready}` | Active | Health probes (shared-secret-exempt). |
| `POST /v1/resource*`, `/v1/assessment/*`, `/v1/analytics/*` | Stubbed | Phase 7–9 surfaces (rubrics, grading, class/student analytics, parent messages, briefings). |

#### Design

- **Versioned prompts.** Each feature has prompt modules under `app/services/prompts/<feature>/vN.py`
  that export a `render(input) -> (system_instruction, user_prompt)`; a `registry.py` pins the
  active version per feature, enabling instant rollback and reproducibility (the active prompt
  version is recorded on every response and in `AiUsageEvent`).
- **Structured output** via Gemini JSON mode + hand-rolled JSON schema (no `$ref`/`$defs` for
  Gemini compatibility), validated against Pydantic models; invalid output → `AiInvalidOutputError`.
- **Resilience.** `tenacity` exponential backoff on 429/503/timeout; content-filter blocks →
  `AiContentFilteredError`; exhausted retries → `AiUpstreamTimeoutError`.
- **Cost accounting.** A pricing table (`app/services/cost.py`) computes per-call USD estimates;
  every response returns `meta` with model, prompt version, token counts, cost, duration, and
  cache-hit ratio.
- **Auth.** Internal-only: every non-health request must present a constant-time-validated
  `x-internal-token` shared secret, with `AI_INTERNAL_TOKEN_NEXT` for zero-downtime rotation.
- **Serialization** uses `orjson`; logs are structured via `structlog`; OpenTelemetry instruments
  FastAPI + outbound httpx and wraps Gemini calls in custom spans.

### 8.4 Shared Packages

| Package | Purpose |
|---|---|
| [`@app/config`](packages/config/) | Shared TypeScript, ESLint, Prettier, and Tailwind presets. |
| [`@app/types`](packages/types/) | Shared domain types and the OpenAPI-derived `ApiPaths` used by the frontend client. Admin `/admin/*` types are hand-authored (the generated client does not cover them). |
| [`@app/zod-schemas`](packages/zod-schemas/) | Single source of truth for request/response validation, consumed by both the backend pipe and the frontend forms. **Import via subpaths** (`@app/zod-schemas/contact`), never the barrel — webpack cannot resolve the barrel's `.js` re-exports. |
| [`@app/ui`](packages/ui/) | The design system: shadcn/ui primitives, the "Warm Studio" token layer, and shared editorial components. |
| [`@app/i18n`](packages/i18n/) | Shared locale utilities. |
| [`@app/observability`](packages/observability/) | pino logger plus Sentry and OpenTelemetry initializers shared by backend and (conceptually) frontend. |

---

## 9. Data Model

**Source of truth:** [backend/prisma/schema.prisma](backend/prisma/schema.prisma) (~73 models,
PostgreSQL 16). Most domain tables support **soft delete** via a Prisma client extension
(`backend/prisma/extensions/soft-delete.ts`), so destructive operations are recoverable and
auditable.

### 9.1 Domains

```mermaid
erDiagram
    User ||--|| Profile : has
    User ||--|| UserPreferences : has
    User ||--o{ Classroom : teaches
    User ||--o{ Session : has
    User ||--o{ RefreshToken : has
    Classroom ||--o{ Enrollment : contains
    Classroom ||--o{ SyllabusUnit : has
    SyllabusUnit ||--o{ SyllabusTopic : has
    Student ||--o{ Enrollment : "enrolled via"
    Classroom ||--o{ Assignment : has
    GradeCategory ||--o{ Assignment : groups
    Assignment ||--o{ Grade : graded_by
    Student ||--o{ Grade : receives
    Grade ||--o{ GradeChangeLog : audited_by
    Student ||--o{ AttendanceRecord : has
    Student ||--o{ RiskScore : scored_by
    Student ||--o{ Intervention : targeted_by
    Student ||--o{ LearningGoal : pursues
    Classroom ||--o{ ClassSession : hosts
    ClassSession ||--o{ TranscriptChunk : produces
    ClassSession ||--o{ SessionSummary : summarized_by
```

| Domain | Representative models |
|---|---|
| **Identity & Auth** | `User`, `Profile`, `UserPreferences`, `UserIntegration`, `Session`, `RefreshToken`, `PhoneVerification` |
| **Classroom & Roster** | `Classroom`, `SyllabusUnit`, `SyllabusTopic`, `Student`, `Enrollment` |
| **Gradebook & Assessment** | `GradeCategory`, `Assignment`, `Grade`, `GradeChangeLog`, `AttendanceRecord` |
| **Student Success** | `StudentNote`, `CommunicationLog`, `LearningStandard`, `AssignmentStandard`, `StandardMastery`, `RiskScore`, `Intervention`, `InterventionNote`, `LearningGoal` |
| **Content & Library** | `LessonPlan`, `Resource`, `Presentation`, `Quiz`, `LibraryFavorite` |
| **Calendar** | `CalendarCategory`, `CalendarEvent` |
| **Community** | `Community`, `CommunityMembership`, `CommunityPost`, `CommunityComment`, `PostVote`, `SavedPost` |
| **ClassScribe (live class)** | `ClassSession`, `ClassSessionConsent`, `TranscriptChunk`, `SessionBookmark`, `SessionSummary` |
| **AI Usage & Billing** | `AiUsageEvent`, `AiUsageDaily` |
| **System & Ops** | `SystemSetting`, `ActivityLog`, `Notification`, `ContactMessage`, `DailyMetric` |
| **Admin & Governance** | `Permission`, `RolePermission`, `AdminGrant`, `AdminAuditLog`, `ImpersonationSession`, `FeatureFlag`, `UserNote`, `DataSubjectRequest`, `AdminSavedView` |
| **Migration** | `MigrationQuarantine`, `MigrationState` |

### 9.2 Notable Patterns

- **Soft delete** on user-content and roster tables (recoverable, audit-friendly).
- **Audit-first admin.** `AdminAuditLog` records every administrative action; `ImpersonationSession`
  records support impersonations with expiry.
- **AI usage ledger.** `AiUsageEvent` (per call) + `AiUsageDaily` (rollups) back the admin AI-cost
  dashboards and per-user budgeting.
- **Source provenance.** `ClassroomSource` / `IntegrationProvider` distinguish locally-created data
  from eMaktab / Google-synced data, and `SyncStatus` tracks reconciliation.
- **Migration safety.** `MigrationQuarantine` and `MigrationState` support the rehearsed legacy →
  v2 cutover (see [§21](#21-data-migration--cutover)).

Migrations are managed by Prisma Migrate under `backend/prisma/migrations/`; seeds live in
`seed.ts` (dev) and `seed-e2e.ts` (deterministic E2E accounts).

---

## 10. API Design & Conventions

- **Transport:** REST over HTTPS at `/api/v1`, plus Socket.IO for real-time. SSE is used between
  the backend/worker and the AI service for streaming generation.
- **Versioning:** a single global `v1` prefix; new surfaces are added rather than versioned, with
  feature flags gating rollout.
- **Validation:** Zod schemas shared via `@app/zod-schemas`, applied by a `ZodValidationPipe` on the
  backend and by React Hook Form resolvers on the frontend — one schema, both sides.
- **Pagination:** cursor-based. Responses carry `nextCursor`; the frontend uses
  `useInfiniteQuery` and a `nextCursorParam` helper. (A historical envelope mismatch here is fixed
  and recorded in project memory.)
- **Errors:** canonical envelope `{ status, code, message, details }` with a stable
  `ErrorCodes` enum, surfaced consistently from both services.
- **Tracing:** `x-request-id` (ULID) is generated at the edge of every request and threaded through
  logs, error payloads, and downstream service calls.
- **Documentation:** OpenAPI/Swagger is generated by NestJS at `/api/v1/docs` (non-production) and
  drives the typed frontend client.

---

## 11. Authentication & Authorization

### 11.1 Tokens & Sessions

- **Access tokens** are JWTs validated by a Passport `JwtStrategy`
  ([backend/src/modules/auth/strategies/jwt.strategy.ts](backend/src/modules/auth/strategies/jwt.strategy.ts)),
  read from a `Bearer` header (mobile) or the `ta_access` cookie (browser). They embed a session id
  (`sid`) validated against Redis with a **sliding TTL** refreshed on each request. Signing supports
  **dual keys** (`JWT_ACCESS_SECRET` + `..._PREVIOUS`) for zero-downtime key rotation.
- **Refresh tokens** are opaque 32-byte secrets, stored **SHA-256-hashed**, with **family-based
  rotation and replay detection**: presenting a rotated-and-revoked token revokes the entire family
  and raises `REFRESH_TOKEN_REUSED`. The frontend rotates transparently ahead of expiry with
  in-flight de-duplication (`frontend/src/lib/auth-refresh.ts`).

### 11.2 Authorization

A guard chain runs on every protected route:

```
JwtAuthGuard → RolesGuard → PermissionGuard → DenyDuringImpersonationGuard
```

- `@Public()` opts a route out of auth.
- `@Roles(Role.TEACHER, ...)` checks coarse roles.
- `@RequirePermission('audit:read')` checks fine-grained permissions backed by `Permission` /
  `RolePermission` / `AdminGrant`.
- `@DenyDuringImpersonation()` blocks sensitive operations while an admin is impersonating.

### 11.3 Impersonation

Only `ADMIN`/`SUPERADMIN` may impersonate `TEACHER`/`STUDENT` (never other admins). Impersonation
mints an **access-only** token (not refresh-eligible) carrying `impersonator` + `impSessionId`, with
a hard expiry enforced in the JWT strategy and a TTL bounded by `IMPERSONATION_MAX_MINUTES`. Every
impersonation is recorded (`ImpersonationSession` + `AdminAuditLog`), and the frontend reflects the
identity in the UI (command palette, sockets) and auto-expires the session.

---

## 12. Real-Time Architecture

Socket.IO 4 with the **Redis adapter** so any backend instance can deliver an event to any connected
client. Gateways (`backend/src/modules/realtime/`):

| Namespace / Gateway | Purpose |
|---|---|
| `MainGateway` | General updates + presence. |
| `JobsGateway` (`/jobs`) | Background-job status (AI generation, exports). |
| `NotificationsGateway` (`/notifications`) | In-app notification push. |
| `ScribeGateway` (`/scribe`) | Live ClassScribe collaboration. |

WebSocket connections authenticate via a `WsAuthGuard` using short-lived scoped socket tokens (not
the bearer token on the wire). A per-user throttle interceptor rate-limits socket traffic, and a
`PresenceService` tracks connected sockets per user (exposed at `GET /api/v1/presence/{userId}`).
Clients always have a **polling fallback** so functionality degrades gracefully when sockets drop.

---

## 13. Background Jobs & Async Processing

BullMQ 5 over Redis backs all async work. Producers enqueue from controllers/services; processors
run only in worker mode (see [§5.3](#53-process-topology)). Queues include:

```
ai-generation · email · sms · export · virus-scan · cleanup
sync-emaktab · sync-google-calendar · recompute-risk · admin-jobs
```

Each queue has its own retry/backoff/TTL policy, and all queue operations are instrumented with
OpenTelemetry. Job results are persisted (e.g. a generated `LessonPlan` + an `AiUsageEvent`) and
pushed to the client over the `/jobs` namespace; the UI renders progress via a shared
`JobProgressCard`.

---

## 14. AI Integration & Prompt Engineering

The backend never calls Gemini directly. The `ai-gateway` module is a thin, signed HTTP client to
the FastAPI service; AI work is enqueued and processed by workers (so user requests return
immediately with a `jobId`). Design highlights:

- **Streaming** lesson generation flows Gemini → AI service (SSE) → worker → client (`/jobs`
  socket), giving teachers token-by-token feedback.
- **Prompt versioning** (`app/services/prompts/<feature>/vN.py` + `registry.py`) keeps prompts
  immutable and auditable; the active version is stamped on every response and in the usage ledger,
  so a regression can be rolled back by flipping the registry — no redeploy of business logic.
- **Trilingual generation** — prompts carry language-specific instructions (uz/ru/en), so generated
  content matches the teacher's locale, not just the UI chrome.
- **Cost & safety** — every call returns token counts and a USD estimate; content-filter blocks and
  upstream timeouts are mapped to typed errors; per-user AI rate limits and budget overrides are
  enforced at the backend and surfaced in the admin AI console.

---

## 15. Design System & UI/UX

The UI is a custom design system layered on shadcn/ui, themed via CSS variables in
[packages/ui/src/styles/tokens.css](packages/ui/src/styles/tokens.css). The current skin is
**"Warm Studio" / "Teacher's Almanac"** — a warm, editorial aesthetic.

- **Palette.** Light canvas `#F6F4EF` with near-black ink `#1C1A16`; accent blue `#2B57E0`. Colors
  are HSL CSS variables with 50–900 ramps for both `primary` and `accent`, plus semantic tokens
  (`success`, `warning`, `info`, `destructive`) and dark-mode overrides.
- **Typography.** A per-script font stack designed so Cyrillic keeps the editorial feel:
  - Sans (`--font-sans`): **Plus Jakarta Sans** → Inter fallback.
  - Display (`--font-display`): **Newsreader** (Latin serif) → **Lora** (Cyrillic serif fallback) →
    Inter. This keeps Russian / Cyrillic-Uzbek headings serifed rather than dropping to sans.
  - Mono (`--font-mono`): **Space Mono** → Inter.
- **Tokens.** Spacing (page padding, sidebar widths), radii, soft/panel shadows, and standardized
  easing/animation curves are all tokenized, so re-skinning is a token remap rather than a component
  rewrite.
- **Theming.** Light/dark plus a user-selectable accent (blue, emerald, amber, rose, violet, cyan,
  indigo, slate), stored in Zustand + a cookie (for SSR) and synced to the server profile.
- **Editorial devices.** Shared "Eyebrow + serif PageHeader", editorial empty/loading states, a
  `JobProgressCard` generation canvas, and Framer-Motion `Reveal` animations with accent-underline
  tabs give the in-app surfaces a consistent, magazine-like voice.
- **Accessibility.** Verified with `@axe-core/playwright` in the E2E suite.

---

## 16. Internationalization

- **Languages:** Uzbek (`uz`), Russian (`ru`), English (`en`) — Uzbek-first product, English default
  locale fallback.
- **Library:** `next-intl` v4. Locale is negotiated via the `NEXT_LOCALE` cookie → `Accept-Language`
  → default.
- **Messages** live under `frontend/messages/<locale>/<namespace>.json` (flat namespaces such as
  `auth`, `nav`, `dashboard`, `lesson`, `admin`, …). An `i18n:check` script validates key parity.
- **Content vs. chrome.** Beyond UI strings, AI-generated content is produced in the target language
  by locale-aware prompts (see [§14](#14-ai-integration--prompt-engineering)) — a deliberate
  improvement over the legacy system, which translated only chrome.

---

## 17. Security

Threat model and rollout are documented in [docs/threat-model.md](docs/threat-model.md) and
[docs/security-rollout.md](docs/security-rollout.md). Key controls:

- **Password hashing:** Argon2id.
- **CSRF:** double-submit token (`ta_csrf` cookie + `x-csrf-token` header, constant-time compared)
  on state-changing cookie-authenticated routes; bearer-only mobile routes are exempt.
- **Rate limiting:** Redis-backed throttler with named buckets — `default` (60/min/IP), `auth`
  (10/min/IP), `ai` (30/min/user) — relaxed under `NODE_ENV=test`.
- **Transport & headers:** Helmet with a strict CSP (`frame-ancestors 'none'`, scoped `connect-src`
  for `wss:` + backend/AI origins), HSTS (1y + preload), `noSniff`, frameguard deny, strict referrer
  policy. The frontend sets matching `X-Frame-Options`/`X-Content-Type-Options`/`Referrer-Policy`.
- **Secrets:** managed per [docs/secrets.md](docs/secrets.md); JWT and AI shared-secret support
  dual-key rotation for zero-downtime rollover.
- **Bot protection:** Cloudflare Turnstile on public forms.
- **Service-to-service:** the AI service is reachable only with the `x-internal-token` shared secret.
- **Privacy/GDPR:** `DataSubjectRequest` + the admin GDPR module handle export/deletion (DSAR), and
  ClassScribe records explicit `ClassSessionConsent`.
- **Auditability:** all admin actions and impersonations are logged; refresh-token replay triggers
  family revocation.

---

## 18. Observability

- **Logging:** structured JSON — `pino` (backend) and `structlog` (ai-service) — pretty-printed in
  dev, JSON in prod, every line carrying the request id.
- **Tracing:** OpenTelemetry across all three services (FastAPI + httpx auto-instrumentation, custom
  Gemini spans, BullMQ + Socket.IO instrumentation) exporting via OTLP to **Grafana Cloud** (Tempo).
- **Metrics:** Prometheus/OTel metrics (e.g. Gemini calls, retries, content-filter events) →
  Grafana Cloud (Mimir); Loki for logs. Dashboards under [infrastructure/grafana/](infrastructure/grafana/).
- **Errors:** Sentry in all three services (frontend via `@sentry/nextjs` with source-map upload).
- **Health:** liveness/readiness probes on backend (`/api/v1/health/*`) and AI service
  (`/v1/health/*`), checking DB/Redis and used by Fly.io health checks.
- **Product analytics:** Plausible (privacy-friendly, no cookies).

Operational guidance lives in [docs/observability.md](docs/observability.md),
[docs/oncall.md](docs/oncall.md), and [docs/post-launch-monitoring.md](docs/post-launch-monitoring.md).

---

## 19. Infrastructure & Deployment

### 19.1 Local Development

[infrastructure/docker-compose.yml](infrastructure/docker-compose.yml) brings up PostgreSQL 16,
Redis 7, and MailHog (SMTP capture). `pnpm dev` runs all workspaces via Turborepo; the AI service
runs separately as a Python project. Image digests are pinned for reproducibility.

### 19.2 Production Topology

All three services deploy as Docker images to **Fly.io**:

| Service | Staging app | Production app | Notes |
|---|---|---|---|
| Frontend | `ta-frontend-staging` | `ta-frontend` → `ustoz-yordamchisi.uz` | Next.js standalone. |
| Backend | `ta-backend-staging` | `ta-backend` → `api.ustoz-yordamchisi.uz` | HTTP + worker modes. |
| AI service | — | `ta-ai` (Frankfurt) | Blue-green; shared-cpu-1x/512MB; auto start/stop. |

Managed PostgreSQL and Redis sit behind the app tier; **Cloudflare R2** provides S3-compatible
object storage; **Cloudflare** handles DNS (with a scripted launch cutover in
[scripts/cloudflare-dns.mjs](scripts/cloudflare-dns.mjs)).

### 19.3 CI/CD

GitHub Actions ([.github/workflows/](.github/workflows/)):

- **`ci.yml`** — lint, typecheck, unit/integration tests, and coverage gates across the monorepo.
- **`deploy-backend.yml` / `deploy-frontend.yml` / `deploy-ai.yml`** — push to `main` deploys to
  **staging**; a `v*` tag deploys to **production**; each step ends with a health-check curl.
- **`preview.yml`** — per-PR preview environments.
- **`smoke.yml`** — post-deploy smoke tests.

Deployment, environment setup, rollback, and launch procedures are documented in
[docs/runbook.md](docs/runbook.md), [docs/deployment-env.md](docs/deployment-env.md),
[docs/rollback.md](docs/rollback.md), and [docs/launch-checklist.md](docs/launch-checklist.md).

---

## 20. Testing Strategy

| Layer | Tooling | Scope |
|---|---|---|
| **Backend unit/integration** | Vitest + Supertest | Services, guards, controllers; runs serially against a shared test Postgres + Redis; `WORKER_MODE=both` so queue lifecycles are observable. Coverage gates: ~75% lines/statements. |
| **Frontend unit** | Vitest (jsdom) + MSW | `lib/`, `stores/`, and feature hooks; API mocked at the network layer. |
| **E2E** | Playwright | Teacher and admin golden paths against the full local stack (serial workers, dedicated test port, seeded E2E accounts). |
| **Accessibility** | `@axe-core/playwright` | Accessibility scans within E2E. |
| **AI service** | pytest + pytest-asyncio + respx | Endpoints with `GeminiClient` mocked at the wrapper boundary; retry/parse/filter logic, cost, and shared-secret auth. |

Coverage thresholds are enforced as CI gates. The shared `@app/zod-schemas` mean request/response
contracts are validated identically on both sides, shrinking the integration-test surface.

---

## 21. Data Migration & Cutover

The legacy → v2 migration is a first-class, rehearsed process (see
[plan/phase-23-data-migration.md](plan/phase-23-data-migration.md),
[plan/phase-24-cutover-and-launch.md](plan/phase-24-cutover-and-launch.md), and
[docs/cutover.md](docs/cutover.md)):

- **Migration scripts** under [scripts/data-migration/](scripts/data-migration/) (`migrate`,
  `reconcile`, `cutover`) move and verify data.
- **`MigrationQuarantine`** isolates records that fail validation rather than dropping them;
  **`MigrationState`** tracks progress for resumable, idempotent runs.
- **DNS cutover** is scripted and reversible ([scripts/cloudflare-dns.mjs](scripts/cloudflare-dns.mjs)),
  with a documented rollback path.

---

## 22. Key Design Decisions (ADR Summary)

| Decision | Choice | Rationale |
|---|---|---|
| **AI off the request path** | Enqueue → worker → socket push | The single biggest legacy failure was synchronous Gemini calls. Queuing isolates latency and provider failures from user requests. |
| **Dedicated AI microservice** | One FastAPI service fronts Gemini | Consolidates the legacy's three Gemini paths; lets Python/AI iterate independently; keeps the secret server-side. |
| **Internal shared-secret auth (AI)** | `x-internal-token`, not JWT | Simpler for an internal-only service; rotation needs no key infrastructure. |
| **Versioned prompt registry** | Prompt modules + active-version map | Auditable, reproducible, instant rollback without redeploying logic. |
| **Modular monolith backend** | NestJS modules, two run-modes | One codebase, independent HTTP/worker scaling, clean domain boundaries without microservice overhead. |
| **Fastify adapter** | Over Express | Higher throughput for an API-heavy gateway. |
| **Zod everywhere** | Shared `@app/zod-schemas` | One schema validates the API and the forms; types derive from runtime schemas. |
| **Refresh-token family rotation** | Hashed, replay-detected | Detects token theft and revokes the whole family on reuse. |
| **Socket.IO + Redis adapter** | Over raw WS | Rooms/namespaces, presence, and horizontal scale out of the box. |
| **Soft delete** | Prisma extension | Recoverability and audit for user content. |
| **Single-tenant model** | No tenant column | The product is per-teacher; org-level multi-tenancy is deferred, not retrofitted awkwardly. |
| **Fly.io for all services** | Over split providers | Uniform Docker deploys, blue-green, EU region near users, infra-as-code via `fly.toml`. |
| **Token-remap design system** | CSS-variable tokens | Re-skin (Warm Studio) without touching components; per-script fonts keep Cyrillic editorial. |

---

## 23. Performance & Scalability

- **Independent scaling.** HTTP and worker tiers scale separately via `WORKER_MODE`; the AI service
  auto-starts/stops on Fly.io with concurrency limits.
- **Streaming UX.** SSE generation gives perceived speed even when total generation is slow.
- **Caching & dedup.** Redis caches sessions and rate-limit state; the frontend dedupes concurrent
  token refreshes and uses TanStack Query caches with optimistic updates.
- **Cursor pagination.** Avoids deep-offset scans on large lists.
- **Full-text search.** PostgreSQL `fullTextSearchPostgres` powers library search without a separate
  search engine.
- **Prompt caching.** The AI service reports Gemini cache-hit ratios, informing prompt design to
  maximize reuse and reduce cost.
- **Single-region first, multi-region ready.** Redis adapter + stateless services keep the door open
  for multi-region without re-architecture.

---

## 24. Future Work & Roadmap

- **Activate stubbed AI surfaces** — resources, presentations, visual boards, rubrics, work
  assessment, batch analysis, and class/student analytics + parent messaging (AI-service Phases
  7–9).
- **Richer readiness probe** — model warmup / Gemini connectivity check on `/v1/health/ready`.
- **Org-level multi-tenancy** — if the product moves from per-teacher to school/district accounts.
- **Multi-region deployment** — leveraging the stateless + Redis-adapter foundation.
- **Minor frontend follow-ups** — editor export polish, reset-password states, and CI action pinning
  (tracked in project memory).

---

## 25. Glossary

| Term | Meaning |
|---|---|
| **Ustoz Yordamchisi** | Uzbek for "Teacher's Assistant" — the product name. |
| **ClassScribe** | Live in-class audio transcription + AI summary feature. |
| **eMaktab** | Local Uzbek school information system integrated for roster/grade sync. |
| **Lesson Copilot** | The AI-assisted lesson-plan generation/refinement flow. |
| **Warm Studio / Teacher's Almanac** | The editorial design-system skin. |
| **DSAR** | Data Subject Access Request (GDPR export/deletion). |
| **RBAC** | Role-Based Access Control. |
| **SSE** | Server-Sent Events (used for streaming generation). |
| **Worker mode** | Backend process that consumes BullMQ jobs instead of serving HTTP. |

---

*This document is maintained alongside the code. When a design changes, update the relevant section
here in the same PR. The build plan in [plan/](plan/) records how we got here; this document
records where we are.*
