# Phase 7 — Lesson / Resource / Presentation / Syllabus API

> Token cost: **large** (~70–100k). Four content domains; each maps to a Prisma table + an AI-backed generator.

## Prerequisites
- Phases completed: 0–6.
- Required env vars: from prior phases.
- Required services: full stack (postgres, redis, backend, worker, ai-service).

## Context for fresh session

By now the platform has auth, users, an AI microservice, and a job queue. Phase 1 created the Prisma models `LessonPlan`, `Resource`, `Presentation`, `Quiz`, `LibraryFavorite`, `SyllabusUnit`, `SyllabusTopic`. Phase 5 has lesson-plan AI working but persists nothing meaningful yet — Phase 6 wraps it in a job.

This phase ships the proper persistence + endpoint pattern for all four "AI-generated content" types, plus the syllabus tree (Units → Topics) that lesson plans optionally hang off. Library is the read surface over the four tables.

## Goal
For each of `lessons`, `resources`, `presentations`, `quizzes`:
- Full CRUD with cursor pagination, soft delete, ownership-scoped queries.
- `POST /generate` enqueues an `ai-generation` job (Phase 6 already wired); the worker calls the AI service and persists the row, marking the job complete.
- Optional linking to `classroomId` / `syllabusTopicId`.
- Favorite/unfavorite (`LibraryFavorite` table).

Plus the syllabus module: classroom-scoped Units → Topics CRUD with ordering.

Plus a unified `GET /api/v1/library` query that returns items across all four tables, filtered by `type`, `subject`, `gradeLevel`, `tags`, `q` (free-text), sorted by `updatedAt desc` or `favoritesFirst`.

## Deliverables (checklist)

### Schema-side glue
- [ ] `LessonPlan`, `Resource`, `Presentation`, `Quiz` already exist (Phase 1). Add `tags String[]` if missing. Add `searchVector` generated column via raw SQL migration for full-text search on `(title || ' ' || subject)` — Postgres `tsvector` with `english` dictionary fallback, `simple` for non-English content.
- [ ] `LibraryFavorite` already exists. Confirm `(userId, itemId)` PK.

### Lessons module
- [ ] [`backend/src/modules/lessons/lessons.module.ts`](../backend/src/modules/lessons/lessons.module.ts), `.controller.ts`, `.service.ts`, `.repository.ts`, `dto/`.
- [ ] Endpoints:
  - `GET /api/v1/lessons?cursor=&limit=&subject=&gradeLevel=&q=` — list (auth required, ownerId = current user).
  - `POST /api/v1/lessons` — manual create (no AI).
  - `POST /api/v1/lessons/generate` — enqueues `ai-generation` job with feature `lesson-plan`; returns `{ jobId }`.
  - `GET /api/v1/lessons/:id`
  - `PATCH /api/v1/lessons/:id` — partial update (title, tags, classroomId, etc.; activities are AI-output, edits allowed).
  - `DELETE /api/v1/lessons/:id` — soft delete.
  - `POST /api/v1/lessons/:id/duplicate` — clones a lesson into the current user's library; useful for "I want a copy with my edits".
  - `POST /api/v1/lessons/:id/refine` — enqueues `ai-generation` job feature `refine-lesson` with the current plan + an instruction string; on completion overwrites or branches a new lesson (decide per request via `?mode=overwrite|branch`).
  - `POST /api/v1/lessons/:id/visual-board` — enqueues feature `visual-board`; image stored to R2 (Phase 11) — for this phase, persist the data URL or temporary URL.

### Resources module
- [ ] Same pattern, but `POST /generate` calls feature `resource`. Types of resources: `WORKSHEET`, `EXERCISES`, `READING`, `STUDY_GUIDE` — encode in `Resource.kind` enum.

### Presentations module
- [ ] Same pattern. `POST /generate` for feature `presentation`. Slides array is structured JSON (per architecture §16 — typed via Zod schema). Image generation per slide is a fan-out: the processor enqueues sibling `presentation-slide-image` jobs and waits.
- [ ] `POST /presentations/:id/export` enqueues an `export` job (Phase 6 stubbed); the worker renders PPTX/PDF, uploads to R2, returns a signed URL via job result. (PPTX rendering library: `pptxgenjs`; pin in `backend/package.json`. The legacy frontend had this client-side — server-side is more reliable for slide assets.)

### Quizzes module
- [ ] `POST /generate` for feature `rubric` or `quiz` (decide which active prompt). The output is a structured set of questions + answer keys.
- [ ] `POST /quizzes/:id/scan` — accepts an image upload (handled via R2 presigned URL — Phase 11 owns the upload; this phase accepts a `r2Key` and runs `assess-work`/`scan-quiz` against it).

### Syllabus module
- [ ] [`backend/src/modules/syllabus/syllabus.module.ts`](../backend/src/modules/syllabus/syllabus.module.ts) + controller/service/repository.
- [ ] Endpoints:
  - `GET /api/v1/classrooms/:classroomId/syllabus` — returns `{ units: [{ id, title, order, topics: [...] }] }`. Ownership check via classroom.teacherId.
  - `POST /api/v1/classrooms/:classroomId/syllabus/units` — create unit; `order` auto-appended.
  - `PATCH /api/v1/syllabus/units/:id`
  - `DELETE /api/v1/syllabus/units/:id` — cascade-deletes topics; warn in response if assignments are attached (foreign key SetNull on topics).
  - `POST /api/v1/syllabus/units/:id/topics`
  - `PATCH /api/v1/syllabus/topics/:id`
  - `DELETE /api/v1/syllabus/topics/:id`
  - `PATCH /api/v1/syllabus/units/reorder` — body `{ classroomId, unitIds: string[] }`; transactional reorder.
  - `PATCH /api/v1/syllabus/topics/reorder` — body `{ unitId, topicIds }`.

### Library module
- [ ] [`backend/src/modules/library/library.module.ts`](../backend/src/modules/library/library.module.ts).
- [ ] Endpoints:
  - `GET /api/v1/library?type=&q=&subject=&gradeLevel=&tags=&favoritesOnly=true|false&cursor=&limit=` — UNION query across four tables, normalized into a `LibraryItemSummary` shape: `{ id, type, title, subject, gradeLevel, tags, createdAt, updatedAt, isFavorite, thumbnailUrl }`. Cursor encodes the union state — implement via a single materialized view or a synthesized cursor + per-type pagination (simpler).
  - `POST /api/v1/library/favorite` — body `{ type, itemId }`.
  - `DELETE /api/v1/library/favorite/:type/:itemId`.

### AI-gateway updates
- [ ] Add producers for: `resource`, `presentation`, `rubric`, `assess-work`, `refine-lesson`, `visual-board`. Each maps a domain payload to an `AiGenerationJob`.
- [ ] Worker processors call the respective AI service endpoints. Each processor persists into its target table within the same DB transaction as marking the job done.

### Tests
- [ ] [`backend/test/lessons/crud.e2e-spec.ts`](../backend/test/lessons/crud.e2e-spec.ts) — full CRUD, pagination, soft-delete invisibility, ownership rejection.
- [ ] [`backend/test/lessons/generate.e2e-spec.ts`](../backend/test/lessons/generate.e2e-spec.ts) — mock AI service; enqueue → worker runs → row appears → job result links to row id.
- [ ] [`backend/test/syllabus/reorder.e2e-spec.ts`](../backend/test/syllabus/reorder.e2e-spec.ts) — reorder works transactionally; gap-or-duplicate input rejected.
- [ ] [`backend/test/library/search.e2e-spec.ts`](../backend/test/library/search.e2e-spec.ts) — seed 5 lessons + 5 resources + 5 quizzes; assert filtering, pagination, favorites-first.

## Implementation guidance

- **Don't denormalize titles or tags** across tables. The `Library` query is the only place that unifies; do it there.
- **Reorder operations** are deceptively common bug sources. Use the "fractional indexing" trick if frequent insertions hurt: store `order` as `Decimal` and place new items at the midpoint of neighbors. For v1, integer order + transactional re-numbering on insert is fine.
- **Slide-image fan-out**: enqueue child jobs, use `job.id` parent tracking; when all children complete, the parent job marks itself complete. BullMQ's `flow producer` supports this — use it.
- **`r2Key` parameter**: an opaque string the FE obtains from `POST /files/upload-url` (Phase 11). The backend treats it as identifier only; no R2 calls in this phase except verifying ownership.
- **Soft delete & favorites**: the favorite table doesn't soft-delete; favoriting a soft-deleted item is impossible because the query joins on the live tables.
- **Search**: Postgres `tsvector` is good enough for thousands of items per user. If we ever need multi-language ranking, consider Meilisearch later.
- **`POST /generate` payloads** carry both AI parameters (subject, gradeLevel, language, topic, etc.) and ownership context (`classroomId?`, `syllabusTopicId?`). The worker persists with these set.

## Success criteria (verification commands)

```bash
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -d '{"email":"t@example.com","password":"GoodPass!2345"}' -H 'content-type: application/json' | jq -r .accessToken)

# Manual create
curl -s -X POST http://localhost:3001/api/v1/lessons -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"title":"Fractions intro","subject":"Math","language":"en","gradeLevel":"5","objectives":[],"materials":[],"activities":[]}' | jq

# Generate via AI
JOB=$(curl -s -X POST http://localhost:3001/api/v1/lessons/generate -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"subject":"Math","gradeLevel":"5","topic":"introduction to fractions","language":"en"}' | jq -r .jobId)
# Poll until done
for i in {1..30}; do
  S=$(curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/jobs/$JOB | jq -r .status); echo "$S"; [ "$S" = "completed" ] && break; sleep 1
done

# Library
curl -s -H "Authorization: Bearer $ACCESS" "http://localhost:3001/api/v1/library?limit=5" | jq

# Tests
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not implement R2 uploads. Phase 11 owns file storage.
- Do not implement client-side editor flows for slides/lessons. Phase 15 owns the frontend.
- Do not implement export download UI. Phase 15.
- Do not denormalize Library into a single table. The polymorphism is real; respect it.

## Trade-offs

- **Four tables vs. one polymorphic table**: we chose four because the inner shape of a lesson is very different from a quiz. The Library UNION query is the cost.
- **AI generation as queued vs. streaming**: queued is the contract here. Streaming is layered on by Socket.io in Phase 9 — the worker emits `progress` events that the FE consumes.

## Handoff to next phase

After this phase:
- All four content types persist, are searchable, favoriteable, exportable.
- Syllabus tree CRUD complete; ready for assignments (next phase) to link by `topicId`.

Phase 8 picks up here and builds the gradebook, attendance, assignments, intervention APIs.
