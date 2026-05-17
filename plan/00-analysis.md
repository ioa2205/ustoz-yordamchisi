# Phase 00 — Deep Analysis of Current Repository

> Audience: the principal engineer (you, future) who will execute the rebuild. Read this once at session start, never again. Every claim here cites a file path. If a fact looks stale by the time you read it, `git log` is authoritative — but the *shape* of the system below will not have changed meaningfully without a major commit message saying so.

---

## 0. TL;DR

The repo is a **rapidly-grown SPA monolith** that confused itself mid-refactor. Architecturally:

- One FastAPI backend (~150 endpoints, 13 routers, Alembic-managed Postgres schema) — **the core is sound**.
- One Vite/React 19 frontend (~16.5 KLOC TSX in `src/components/`, no test coverage) — **scattered state, mid-migration directory layout**.
- One Node/Express proxy (`server/`) — **alive in production**, exists to hide the Gemini API key from the browser and to relay a Gemini WebSocket session. Overlaps in spirit (not in code) with `backend/routers/ai.py`.
- Three Gemini paths: backend → Gemini (structured), proxy → Gemini (free-form/streaming), and a `websocket-interceptor.js` injected by the proxy.
- One i18n module: a single TypeScript dictionary file, three languages (en/ru/uz), ~400 keys, no AI-output translation.
- No queue. No Redis. No background jobs. Gemini calls happen inside HTTP request handlers. **This is the dominant latency and scaling risk.**

The rebuild is justified.

---

## 1. Feature Inventory

| Feature | Primary component(s) | Backend touch-point | Notes |
|---|---|---|---|
| Lesson Copilot (AI lesson plan + refine + visual board) | [src/components/LessonCopilot.tsx](../src/components/LessonCopilot.tsx) | `POST /api/ai/lesson-plan`, `/refine-lesson`, `/visual-board` ([backend/routers/ai.py](../backend/routers/ai.py)) | Persists to LibraryItem; visual board uses `gemini-3-pro-image-preview` |
| Resource Generator (worksheets, exercises) | [src/components/ResourceGenerator.tsx](../src/components/ResourceGenerator.tsx) | `POST /api/ai/resource` | Output cached to localStorage |
| Assessment Assistant (essay / math / code grading) | [src/components/AssessmentAssistant.tsx](../src/components/AssessmentAssistant.tsx) | `POST /api/ai/assess-work`, `/batch-analysis`, `/rubric`, `/scan-quiz` | Uses Gemini pro for grading |
| Gradebook + Student Profiles | [src/components/Gradebook.tsx](../src/components/Gradebook.tsx) (170 KB) | `/api/classrooms/*`, `/api/ai/analyze-class`, `/analyze-student`, `/parent-message` | Touches 13 SQLAlchemy models |
| Classroom Tools (attendance, quick actions) | [src/components/ClassroomTools.tsx](../src/components/ClassroomTools.tsx) | `/api/classrooms/{id}/attendance`, `/students`, `/notes` | |
| ClassScribe (live class transcription + summary) | [src/components/ClassScribeWidget.tsx](../src/components/ClassScribeWidget.tsx), [src/components/LiveClassMode.tsx](../src/components/LiveClassMode.tsx), [src/services/ClassScribeService.ts](../src/services/ClassScribeService.ts), [src/services/AudioService.ts](../src/services/AudioService.ts) | `POST /api/ai/teacher-summary`, `/student-summary` | **Transcription is client-side** (Web Speech API). No WS. |
| Library (saved artefacts) | [src/components/Library.tsx](../src/components/Library.tsx) | `/api/library` ([backend/models/library.py](../backend/models/library.py)) | `LibraryItem.content` is JSON blob |
| Community Hub (posts, votes, comments) | [src/components/CommunityHub.tsx](../src/components/CommunityHub.tsx) | `/api/communities/*`, `/api/posts/*` | Includes savedposts, vote types UP/DOWN/null |
| Calendar (with Google sync) | [src/components/Calendar.tsx](../src/components/Calendar.tsx), [src/components/CalendarLayout.tsx](../src/components/CalendarLayout.tsx), [src/components/view/](../src/components/view/) | `/api/calendar/events`, `/api/google/events` | Google tokens stored in `UserProfile.google_calendar_config` JSON |
| Presentation Builder (Gamma-like slide gen) | [src/components/PresentationBuilder.tsx](../src/components/PresentationBuilder.tsx) | `POST /api/ai/presentation` | Uses Pollinations.ai for images (see [tasks/todo.md](../tasks/todo.md)) |
| Syllabus Manager | [src/components/SyllabusManager.tsx](../src/components/SyllabusManager.tsx) | `/api/classrooms/{id}/syllabus` (SyllabusUnit/Topic) | |
| Settings | [src/components/Settings.tsx](../src/components/Settings.tsx) | `PATCH /api/users/profile`, `/auth/change-password` | Profile + theme + accent + integrations |
| Onboarding Flow | [src/components/OnboardingFlow.tsx](../src/components/OnboardingFlow.tsx) | `PATCH /api/users/profile` | Subject/institution/experience |
| Morning Briefing | [src/components/MorningBriefing.tsx](../src/components/MorningBriefing.tsx) | `POST /api/ai/morning-briefing` | Reads ClassContext |
| Intervention Suggestions + Risk Scoring | (UI inside Gradebook) | `/api/classrooms/{id}/risk-analysis`, `/interventions`, `/learning-goals` ([backend/routers/intervention.py](../backend/routers/intervention.py)) | "Phase 2" of legacy plan; partially shipped |
| Admin Dashboard | [src/components/admin/](../src/components/admin/), `src/pages/AdminDashboard.tsx` | `/api/admin/*` (22 endpoints) | Bulk user ops, activity logs, settings, CSV exports |
| Marketing site | [pages/marketing/](../pages/marketing/) (5 pages) + [src/components/landing/](../src/components/landing/) (15 components) | None | GSAP + Framer Motion; lazy-loaded |
| Auth: email/pwd + Google OAuth + phone verify | [src/context/AuthContext.tsx](../src/context/AuthContext.tsx), `src/pages/auth/*` | `/api/auth/*`, `/api/google/*`, `/api/auth/phone/*` | bcrypt + JWT in httpOnly cookie |
| eMaktab grade sync | [src/services/emaktabService.ts](../src/services/emaktabService.ts) | None (frontend-only stub) | Local Uzbek school system; backend stubs only |
| Voice input (chat) | [src/components/VoiceInput.tsx](../src/components/VoiceInput.tsx), [src/components/AudioLevelIndicator.tsx](../src/components/AudioLevelIndicator.tsx) | Web Speech API; backend `/api/ai/transcribe` if fallback | |

**18 user-facing features.** Treat each as a candidate vertical-slice module in the rebuild.

---

## 2. Data Model Inventory

Counted against [backend/models/](../backend/models/) + the implicit shape from [src/types.ts](../src/types.ts).

### 2.1 Core auth & identity

- **User** ([backend/models/user.py:15](../backend/models/user.py)) — UUID pk, email (unique idx), `hashed_password` (nullable, for OAuth users), `is_active`, `role` ∈ {user, admin, superadmin}, `google_id` (unique idx), `phone_number` (unique idx), `phone_verified`, `auth_provider` ∈ {email, google, phone}.
- **UserProfile** ([backend/models/user.py](../backend/models/user.py)) — 1:1 with User. Includes 8 JSON columns: `teaching_context`, `integrations`, `emaktab_config`, `google_calendar_config`, plus `ui_language`, `theme`, `accent_color`. **Anti-pattern**: `google_calendar_config` and `emaktab_config` carry OAuth tokens in plain JSON; should be encrypted.
- **PhoneVerification** ([backend/models/phone_verification.py](../backend/models/phone_verification.py)) — phone, 6-digit code, `expires_at`, `attempts`, `verified`, `used`.

### 2.2 Classroom domain (16 models, the heart of the app)

Lives in [backend/models/classroom.py](../backend/models/classroom.py).

- `Classroom` (teacher_id FK, subject, grade_level, academic_year, is_active, is_archived)
- `SyllabusUnit` → `SyllabusTopic` (ordered hierarchy under a classroom)
- `Student` (created_by FK; optionally linked to a User; external_id for Emaktab sync)
- `Enrollment` (Classroom×Student, status ∈ ACTIVE/DROPPED/TRANSFERRED)
- `Assignment` (type ∈ HOMEWORK/CLASSWORK/QUIZ/TEST/PROJECT; FK to SyllabusTopic + GradeCategory; max_score)
- `Grade` (student×assignment; score, feedback, sync_status pending/synced/error)
- `AttendanceRecord` (status ∈ PRESENT/ABSENT/LATE/EXCUSED)
- `StudentNote` (POSITIVE/BEHAVIORAL/ACADEMIC/GENERAL)
- `CommunicationLog` (EMAIL/PHONE/IN_PERSON/MESSAGE)
- `GradeCategory` (weighted, drop_lowest)
- `LearningStandard` + `StandardMastery` (NOT_ASSESSED → ADVANCED)
- `GradeChangeLog` (audit trail per Grade edit)
- M:M `assignment_standards` (Assignment ↔ LearningStandard)

### 2.3 Intervention domain ([backend/models/intervention.py](../backend/models/intervention.py))

- `RiskScore` (student×classroom, composite 0–100, level LOW/MED/HIGH/CRITICAL; sub-scores: grade_trend, missing_work, attendance, recent_performance, ai_prediction)
- `Intervention` (type ∈ TUTORING/PARENT_CONTACT/MODIFIED_ASSIGNMENT/PEER_SUPPORT/EXTRA_PRACTICE/ONE_ON_ONE/STUDY_GROUP/COUNSELOR_REFERRAL/OTHER; status SUGGESTED → COMPLETED; effectiveness_rating 1–5; ai_rationale text)
- `LearningGoal` (target_metric, target_value, progress_percentage; milestones JSON)
- `InterventionNote` (free-form per intervention)

### 2.4 Calendar, Library, Community

- `CalendarEvent` + `CalendarCategory` — supports both local and Google-sourced events (`type ∈ lesson/meeting/personal/other/google`, `google_event_id` nullable).
- `LibraryItem` — `type ∈ LESSON_PLAN/RESOURCE/PRESENTATION/QUIZ`; `content` is opaque JSON. **Anti-pattern**: there is no strong typing of `content` per `type`; the FE knows the shape, the DB does not.
- `Community`, `CommunityMembership`, `CommunityPost`, `PostVote`, `CommunityComment`, `SavedPost`.

### 2.5 Admin & ops

- `FeatureUsageLog` — per-call tracking with `is_ai_call`, `ai_model`, `input_tokens`, `output_tokens`, `estimated_cost_usd`, `duration_ms`. Real cost telemetry.
- `ActivityLog` — admin audit trail.
- `SystemSetting` — key→JSON, plus `updated_by`. Used for runtime feature toggles and rate-limit config.
- `ContactMessage` — contact form submissions.

### 2.6 Counts

**~35 tables.** Roughly 4 hot tables (User, Classroom, Grade, FeatureUsageLog), 10 warm, ~20 cold. Schema is denser than the team likely realizes.

---

## 3. API Surface Inventory

13 routers, ~150 endpoints. All under `/api`. Detail:

| Router file | Approx count | Highlights |
|---|---|---|
| [backend/routers/auth.py](../backend/routers/auth.py) | 15 | `POST /register`, `POST /token`, `POST /logout`, `GET /me`, `POST /phone/send-code`, `POST /phone/verify`, `PATCH /profile`. Password strength validation lives here (12+ chars, mixed case, digit, special). |
| [backend/routers/google.py](../backend/routers/google.py) | 6 | `GET /google/login-url`, `GET /google/login/callback`, `GET /google/auth-url`, `GET /google/callback` (calendar grant), `GET /google/events`. **Two OAuth flows**: login vs calendar grant. |
| [backend/routers/users.py](../backend/routers/users.py) | 18 | `GET /users/{id}`, `PATCH /users/{id}`, profile sub-routes, user-scoped library. |
| [backend/routers/ai.py](../backend/routers/ai.py) | **~40** | All Gemini-backed: lesson-plan, refine-lesson, visual-board, ice-breaker, resource, presentation, rubric, assess-work, batch-analysis, analyze-class, analyze-student, parent-message, transcribe, text-to-speech, scan-quiz, analyze-textbook, intervention-suggestions, learning-goals, morning-briefing, teacher-summary, student-summary. **Every call blocks the request thread**. |
| [backend/routers/classroom.py](../backend/routers/classroom.py) | 28 | `/classrooms/*` (CRUD), `/students`, `/grades`, `/attendance`, `/gradebook`, `/syllabus`, `/assignments`. Largest router. |
| [backend/routers/communities.py](../backend/routers/communities.py) | 22 | Communities, memberships, posts, comments, joins, access codes. |
| [backend/routers/posts.py](../backend/routers/posts.py) | 16 | Post-level routes split out (CRUD + comments + vote). |
| [backend/routers/library.py](../backend/routers/library.py) | 10 | Library CRUD, favorite toggle, by-type listing. |
| [backend/routers/calendar.py](../backend/routers/calendar.py) | 8 | Events + categories CRUD. |
| [backend/routers/admin.py](../backend/routers/admin.py) | 22 | Stats, user listing/bulk ops, activity logs, settings, CSV exports (in-memory, not streamed — see §8). |
| [backend/routers/contact.py](../backend/routers/contact.py) | 4 | Public contact form + admin moderation. |
| [backend/routers/intervention.py](../backend/routers/intervention.py) | 12 | Risk analytics, interventions, learning goals. |
| [backend/routers/demo.py](../backend/routers/demo.py) | 3 | Seed/demo endpoints — should not exist in prod. |

**Error format**: not standardized. Most endpoints `raise HTTPException(status_code, detail=str)`. Some return `{"error": "..."}` objects. **Inconsistent — fix in rebuild.**

**Pagination**: schema exists in [backend/schemas/pagination.py](../backend/schemas/pagination.py) but is not consistently enforced. Several list endpoints fetch all rows.

**Versioning**: none. No `/v1`.

---

## 4. External Integrations

| Service | Where called from | Auth | Status |
|---|---|---|---|
| **Google Gemini** (3 models) | [backend/services/gemini_service.py:27-36](../backend/services/gemini_service.py) (structured); [server/server.js:96-220](../server/server.js) (proxy/HTTP); [server/server.js:304-398](../server/server.js) (proxy/WebSocket) | `GEMINI_API_KEY` in env, injected as `X-Goog-Api-Key` | Live |
| **Google OAuth** (login) | [backend/routers/google.py](../backend/routers/google.py) `/google/login-url`, `/google/login/callback` | `GOOGLE_CLIENT_ID/SECRET` | Live |
| **Google Calendar** | [backend/routers/google.py](../backend/routers/google.py) `/google/events` builds `calendar:v3` service with stored tokens | OAuth access+refresh in `UserProfile.google_calendar_config` JSON | Live |
| **Eskiz.uz SMS** | [backend/services/sms_service.py](../backend/services/sms_service.py) | `ESKIZ_EMAIL`/`ESKIZ_PASSWORD`; bearer token cached 25 days | Live (Uzbekistan SMS) |
| **eMaktab** | Frontend only; [src/services/emaktabService.ts](../src/services/emaktabService.ts) | Username/password from teacher (passed through) | Frontend-only stub |
| **Pollinations.ai** (image gen for slides) | Frontend; URLs constructed in [src/components/PresentationBuilder.tsx](../src/components/PresentationBuilder.tsx) | None | Live, ad-hoc |
| **Click.uz / Payme / Stripe** | Env keys exist; **no code** | n/a | Not implemented |
| **SMTP / Telegram** | Env keys exist; **no code** | n/a | Not implemented |

---

## 5. Real-Time Surfaces

This is the part of the system that looks simple and isn't.

### 5.1 ClassScribe — "live class transcription"

- **Client-side STT**, not server-side. [src/services/ClassScribeService.ts](../src/services/ClassScribeService.ts) wraps the browser `SpeechRecognition` API. It emits `transcript_chunk` events as the user speaks.
- **MediaRecorder** runs in parallel ([src/services/AudioService.ts](../src/services/AudioService.ts)) to capture an audio blob. The blob is held in memory, never uploaded today.
- **End-of-session** ([src/services/ClassScribeService.ts](../src/services/ClassScribeService.ts) `endSession()`) posts the assembled transcript to `POST /api/ai/teacher-summary` and `/student-summary` for Gemini summarization.
- **No WebSocket today.** No SSE. No live-to-server streaming. The ClassSession lives in `localStorage`; clearing browser data deletes the lesson.
- **Consent** is a one-time modal ([src/components/ClassScribeConsentModal.tsx](../src/components/ClassScribeConsentModal.tsx)), with the consent decision stored in localStorage. **Not legally durable.**

### 5.2 LiveClassMode

UI surface on top of ClassScribe + a "linked lesson" slot from localStorage (`linked_class_lesson` key). Same transport story.

### 5.3 Gemini WebSocket via proxy

The proxy [server/server.js:304-398](../server/server.js) terminates a WS upgrade at `/api-proxy/*` and tunnels to `wss://generativelanguage.googleapis.com`. It queues messages until the upstream connects. This is **only used by an injected `websocket-interceptor.js` shim** ([server/server.js:222](../server/server.js)) on the SPA, which appears to enable live Gemini sessions. Few features actually use this today; mostly dead code paths.

### 5.4 What rebuild needs

The target architecture turns ClassScribe into a *real* live pipeline:
1. Frontend streams audio chunks over Socket.io to the NestJS gateway.
2. Gateway forwards to the Python AI service, which fans out to Gemini Live or Whisper-equivalent.
3. Transcripts streamed back over the same socket.
4. End-of-session enqueues a BullMQ job to render the teacher/student summaries.

Treat ClassScribe as a **stress test** for the queue, gateway, and AI service. If those three work end-to-end here, the rest of the app is easy.

---

## 6. i18n State

- File: [src/utils/i18n.ts](../src/utils/i18n.ts)
- Format: single TypeScript object literal `translations: Record<string, Record<UILanguage, string>>`.
- Languages: `'en' | 'ru' | 'uz'`. Note: [src/types.ts](../src/types.ts) declares a richer `Language` enum (Latin/Cyrillic Uzbek variants); the UI dictionary uses only 3.
- API: `t(key, lang)`. No hook, no provider; the consumer imports `t` directly.
- ~400 keys, prefixed by feature: `nav.*`, `dash.*`, `lesson.*`, `res.*`, `assess.*`, `gradebook.*`, `cal.*`, `community.*`, `scribe.*`, `settings.*`, `common.*`.
- **Coverage gaps**: AI-generated content (lesson plans, feedback, summaries) is whatever language Gemini returns. The prompts pass `language` through, but there's no validation or post-translation. Pydantic error messages are English. The admin panel is largely English.

Rebuild moves this to `next-intl` with JSON dictionaries per locale and message-format pluralization.

---

## 7. Auth Model (current)

Distilled from [backend/routers/auth.py](../backend/routers/auth.py), [backend/services/auth.py](../backend/services/auth.py), [src/context/AuthContext.tsx](../src/context/AuthContext.tsx), and [backend/middleware/csrf.py](../backend/middleware/csrf.py).

- **Registration**: email + password (12+ chars, mixed case, digit, special). Password hashed with **bcrypt** (`gensalt()` defaults). User created `is_active=True`, role `user`. Response sets `auth_token` cookie (httpOnly, SameSite=lax/none depending on env) AND a readable `csrf_token` cookie. Returns JSON `{access_token, user}` for header-fallback consumers.
- **Login**: OAuth2 `password` grant. Issues JWT (HS256, secret `SECRET_KEY`, expiry `ACCESS_TOKEN_EXPIRE_MINUTES`, default 1440 min = 24 h in code, 60 min in `.env.example`). **No refresh tokens.** Cookie has finite life; on expiry the FE gets a 401, redirects to login.
- **Token extraction**: cookie first, then `Authorization: Bearer …` header ([backend/services/auth.py:20-35](../backend/services/auth.py)). Both paths feed the same `get_current_user_required` dep.
- **CSRF**: HMAC-SHA256 double-submit token. Set as a non-httpOnly cookie at login/register. FE must send back as `X-CSRF-Token` header on state-changing methods. Exempted paths: `/auth/*`, `/google/*`, `/health`, `/webhooks/`, `/docs`.
- **Google OAuth**: two distinct flows — *login* (openid+email+profile) and *calendar grant* (calendar.readonly+calendar.events). The calendar grant stores access+refresh tokens in `UserProfile.google_calendar_config` as plain JSON. **Not encrypted.**
- **Phone verification**: 6-digit code SMS via Eskiz, 5-min TTL, attempt-counted. Verified state flipped on user. Phone can be used as a recovery channel and a login factor (`auth_provider='phone'`), though the login route for phone is partial.
- **Roles**: `user` / `admin` / `superadmin`. Enforced in admin routes via dependency check. **No fine-grained permissions**.
- **Frontend state**: [src/context/AuthContext.tsx](../src/context/AuthContext.tsx) holds `user`, `isAuthenticated`, `isLoading`. Token also persisted to `localStorage` under `auth_token` (defeats the httpOnly cookie for any XSS). **Logout does not clear localStorage**; stale tokens linger.

**Net assessment**: the security primitives are good (bcrypt, JWT signing, CSRF double-submit, httpOnly cookies). The mistakes are operational: dual storage of the JWT in both cookie and `localStorage`, no token rotation, OAuth secrets in JSON columns.

---

## 8. Pain Points (specific, not generic)

1. **Two component dirs.** Git status shows `R components/X -> src/components/X` for ~25 files; the move is in-flight but uncommitted. Risk: any pending PR re-introduces the wrong path.
2. **Two page dirs.** Marketing pages at [pages/marketing/](../pages/marketing/); auth/app pages at `src/pages/`. No clear rule.
3. **No frontend tests.** Zero `*.test.tsx` files. ~16.5 KLOC TSX completely uncovered.
4. **Gemini calls block the FastAPI worker.** [backend/routers/ai.py](../backend/routers/ai.py) awaits 5–30 s Gemini calls in-line. With 4 uvicorn workers (Procfile) and 1k concurrent users, the worker pool exhausts under load.
5. **N+1 risk in classroom queries.** Risk scoring ([backend/services/risk_service.py](../backend/services/risk_service.py)) iterates assignments → queries grades per student. No `selectinload`. 50-student class = 50+ queries.
6. **God-object JSON columns.** `UserProfile` has 8 JSON columns; `LibraryItem.content` is opaque. Migrations cannot evolve their inner shape.
7. **`localStorage` is the cache.** Lesson history, gradebook, ClassScribe sessions, settings, theme — all in `localStorage`. There is no React Query, no SWR, no cache invalidation. Cross-device sync does not exist.
8. **Mixed HTTP clients.** [src/services/api.ts](../src/services/api.ts) is axios; [src/services/aiService.ts](../src/services/aiService.ts) is `fetch` + custom retry. Different error handling per service.
9. **No token refresh.** 401 → forced re-login. With a 24 h TTL this is OK, but on shorter TTLs or session-extension flows it's broken.
10. **No structured logs.** Backend uses Python `logging` with format strings. No request IDs, no JSON output, no trace correlation.
11. **No background jobs.** Email, exports (CSV is built in-memory in admin routes), Gemini retries — all live or all blocked. 
12. **Empty `src/components/ui/`.** No primitives library. Every component restyles its own buttons/inputs.
13. **`Dashboard.tsx`, `Sidebar.tsx`, `Header.tsx`** are tiny (7 KB each) and orphaned. The real layout is inside [src/components/Layout.tsx](../src/components/Layout.tsx).
14. **`tsconfig.json` is loose.** No `strict`. `skipLibCheck` on. `allowJs`. Hidden type errors are inevitable.
15. **`dist/` checked in.** [dist/](../dist/) contains build artifacts and screenshots. Should be `.gitignore`d.
16. **Two startup environments behave differently.** `main.py` does `Base.metadata.create_all` in dev but Alembic migrations in prod (lifespan, lines 43-77). Schema drift between environments is guaranteed.
17. **Seeder runs on every startup** and is logged at ERROR level if it fails (non-fatal). Masks real init issues.
18. **CSRF exempts `/api/webhooks/`** ([backend/middleware/csrf.py:64-80](../backend/middleware/csrf.py)) but no webhook signature verification exists, because no webhooks exist. When they do exist, the security hole is pre-cut.
19. **Admin CSV export** ([backend/routers/admin.py](../backend/routers/admin.py)) builds the entire CSV in memory. At 100 k users this is several hundred MB.
20. **Feature toggles default-true.** [backend/middleware/feature_toggle.py](../backend/middleware/feature_toggle.py) — disabling a feature requires explicitly creating a SystemSetting row. No kill-switch table.
21. **GSAP + Framer Motion coexist** ([tasks/lessons.md](../tasks/lessons.md) explicitly says don't consolidate). Two animation libraries in the bundle. Rebuild should pick one (Framer Motion).
22. **`websocket-interceptor.js`** injected by [server/server.js:222](../server/server.js) is a runtime monkey-patch on the SPA. Hard to reason about. Delete.

---

## 9. Things to Drop

- The **Express proxy** (`server/`). Replaced by NestJS API + AI microservice + Socket.io gateway. The Gemini WebSocket pass-through is unused outside the dropped interceptor.
- The **`websocket-interceptor.js`** injection mechanism.
- The **`pages/marketing/`** vs **`src/pages/`** split. One pages directory in Next.js's App Router (`app/(marketing)/*` and `app/(app)/*` route groups).
- **`localStorage` as a cache** — replaced by TanStack Query + server state.
- **GSAP** — keep only Framer Motion.
- **`Dashboard.tsx`, `Sidebar.tsx`, `Header.tsx`** stubs. Layout becomes a single composable shell.
- **`dist/` in version control.**
- **Demo router** (`backend/routers/demo.py`). Seed data is a CLI command in the rebuild, not an HTTP endpoint.
- **Eight JSON columns on UserProfile.** Promote `google_calendar_config`, `emaktab_config`, `integrations`, `teaching_context` to proper tables; encrypt OAuth tokens.
- **Stub payment env vars** until the feature is actually built. Don't leak surface area before the implementation exists.
- **Pollinations.ai** image dependency. Move to Gemini image gen + R2 storage; users shouldn't depend on a third-party free service.
- **`AGENTS.md`** and **`guideline.md`** workflow docs — keep [CLAUDE.md](../CLAUDE.md), drop the rest. They overlap.
- **`update_1.md`, `tsc_errors.log`, `tsc_fix_verify.log`** — debugging artefacts; archive then delete.

---

## 10. Hidden Complexity

These are the things that look like one ticket and aren't.

1. **Consent flow for ClassScribe is legal, not technical.** The current modal stores consent in localStorage. A real rebuild requires durable consent records per student per session, with retention and revocation policies. Multi-party recording laws vary by jurisdiction (Uzbekistan is single-party consent for the recorder, but parents of minors complicate this).
2. **Real-time audio at peak load.** 1 k concurrent transcription sessions × ~16 KB/s of Opus = ~16 MB/s sustained ingress. Socket.io with the Redis adapter handles this fine; the FastAPI proxy never could.
3. **Gemini cost control.** Today the system logs token usage *after* the call. A real rebuild needs **pre-call budget checks**: per-user daily caps, per-org caps, model-tier routing (flash for cheap calls, pro for grading), and prompt caching of system prompts (5 m TTL via Gemini's prompt-caching API).
4. **Google OAuth for two distinct grants** (login + calendar) is a UX subtlety — the user has to grant scopes twice. The rebuild should incrementalize this so login is one click; the calendar grant is requested only when the user opens the calendar feature.
5. **eMaktab integration**. The schema and frontend stub imply two-way sync (grades push to eMaktab, students pull from it). Real-world eMaktab APIs are inconsistent and rate-limited; this should be a queued, retryable, idempotent job, never a synchronous request.
6. **Gradebook editing is multi-user.** Two teachers editing the same gradebook need conflict resolution. The current `Grade` model has `sync_status` (pending/synced/error) which hints at the problem but doesn't solve it. Consider optimistic concurrency via `updated_at` `If-Unmodified-Since`.
7. **Risk score recomputation.** The composite score depends on Grade, AttendanceRecord, Assignment trends — it can't be live-computed on every read for every student. Needs a BullMQ schedule (e.g., nightly per classroom) plus a manual-recompute endpoint.
8. **`LibraryItem.content` polymorphism.** Today it's `Record<string, any>`. Rebuild splits into `LessonPlan`, `Resource`, `Presentation`, `Quiz` tables with strong typing — but old data must migrate.
9. **Presentation Builder image pipeline** ([tasks/todo.md](../tasks/todo.md) v3 in-progress). The current Pollinations URL strategy is fragile; replace with Gemini image gen + R2 + signed URLs. This affects how the FE renders slides.
10. **i18n drift.** The Uzbek language is mid-transition from Cyrillic to Latin in the actual country. The dictionary uses Latin only. Add Cyrillic as a fourth locale only when there is demand; don't try to romanize on the fly.
11. **Onboarding race condition**. Today `OnboardingFlow` writes to `/users/profile`, then the SPA reads and decides whether to show it again. There's no `onboarding_completed_at` column; the gate is inferred from "has subject set". A user who clears their subject re-enters onboarding.
12. **`SystemSetting` JSON values** are typed only at the call site. Admin UI lets you save arbitrary JSON; backend code expects specific shapes. One bad save = silent feature outage.
13. **CORS allowed origins hardcoded** in both the proxy and the backend. Adding a new domain requires a code change. Move to env, allow comma-separated.
14. **Migrations include `Base.metadata.create_all` fallback**. If a fresh DB starts with `ENVIRONMENT=development`, Alembic is bypassed, and migrations may *never* run on that DB. The rebuild uses migrations-only, no `create_all`.
15. **Two Procfiles** (root for proxy, `backend/Procfile` for FastAPI). Cutover must handle both old and new at once for at least a day.

---

## 11. Reference: file sizes worth knowing

(For ad-hoc context budgeting in later phases.)

| File | Lines | Reason it matters |
|---|---:|---|
| [src/components/Gradebook.tsx](../src/components/Gradebook.tsx) | ~3 800 | Single biggest component; the centerpiece refactor. Plan ≥ 2 sessions. |
| [src/components/CommunityHub.tsx](../src/components/CommunityHub.tsx) | ~2 900 | Second biggest. |
| [src/components/AssessmentAssistant.tsx](../src/components/AssessmentAssistant.tsx) | ~2 400 | |
| [src/components/LessonCopilot.tsx](../src/components/LessonCopilot.tsx) | ~2 000 | |
| [src/utils/i18n.ts](../src/utils/i18n.ts) | ~1 200 | Single source for all translation strings. |
| [backend/routers/ai.py](../backend/routers/ai.py) | ~1 500 | All AI endpoints — gets split into the FastAPI AI microservice. |
| [backend/routers/classroom.py](../backend/routers/classroom.py) | ~1 100 | |
| [backend/services/gemini_service.py](../backend/services/gemini_service.py) | ~900 | Prompts and parsers — port verbatim into AI microservice. |
| [backend/routers/admin.py](../backend/routers/admin.py) | ~900 | |
| [server/server.js](../server/server.js) | ~420 | Proxy. To be deleted. |

---

## 12. What this means for the rebuild

The current system is **not broken**, it is **architecturally underdeveloped**. The data model is the most valuable artefact in this repo and should be ported with minor refactors (encrypt tokens, split JSON, add indexes). The frontend should be rewritten on Next.js 15 from scratch with the existing component logic as reference, not as the source. The backend should be rebuilt on NestJS preserving every endpoint contract, with Gemini work split into a Python FastAPI microservice + BullMQ-queued jobs. The Express proxy should die.

Next document: [01-architecture.md](./01-architecture.md).
