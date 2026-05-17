# Phase 8 — Classroom / Gradebook / Students / Assessments / Interventions API

> Token cost: **large** (~80–120k). The richest single domain in the system.

## Prerequisites
- Phases completed: 0–7.
- Required services: same as prior phases.

## Context for fresh session

By now the platform has identity, content, AI, jobs. This phase covers the academic heart: classrooms, students enrolled in classrooms, assignments under syllabus topics, grades on assignments, attendance, student notes, communication logs, grade categories, learning standards, intervention suggestions, learning goals. Architecture reference: §2 (schema — classroom & intervention domains).

Legacy reference for ownership/policy semantics: [`backend/routers/classroom.py`](../backend/routers/classroom.py) and [`backend/routers/intervention.py`](../backend/routers/intervention.py) in old repo. Field-by-field equivalence is required so the data-migration phase has a clean target.

## Goal
Every classroom-related API in legacy form (~40 endpoints across classroom.py + intervention.py) is reproduced on NestJS with: typed Zod request/response schemas, ownership checks (teacher owns classroom, classroom owns student, etc.), cursor pagination on lists, transactional bulk operations for grade entry and attendance.

## Deliverables (checklist)

### Classroom module
- [ ] [`backend/src/modules/classrooms/`](../backend/src/modules/classrooms/) — module + controller + service + repository.
- [ ] Endpoints:
  - `GET /api/v1/classrooms?archived=false&cursor=&limit=` (auth, teacher-scoped).
  - `POST /api/v1/classrooms`
  - `GET /api/v1/classrooms/:id`
  - `PATCH /api/v1/classrooms/:id`
  - `DELETE /api/v1/classrooms/:id` (soft delete; cascade `archivedAt`).
  - `POST /api/v1/classrooms/:id/archive`, `/unarchive`.
  - `GET /api/v1/classrooms/:id/dashboard` — denormalized summary (student count, avg grade, recent risk-score deltas, last 5 assignments). Cached in Redis for 60 s.

### Students module
- [ ] [`backend/src/modules/students/`](../backend/src/modules/students/).
- [ ] Endpoints:
  - `GET /api/v1/students?classroomId=` (teacher-scoped; filters by enrolled classroom).
  - `POST /api/v1/students` — create student, optionally with `classroomId` for immediate enrollment.
  - `GET /api/v1/students/:id`
  - `PATCH /api/v1/students/:id`
  - `DELETE /api/v1/students/:id` — soft delete; cascade deactivates enrollments.
  - `POST /api/v1/students/bulk` — body `{ classroomId, students: [{fullName, ...}] }`; transactional; returns success/failure per row.
  - `POST /api/v1/students/import` — CSV upload (multipart). Parser is server-side. Returns a job ID; processor validates + inserts.
- [ ] Enrollment subroutes:
  - `POST /api/v1/classrooms/:id/enroll` — body `{ studentId }`.
  - `PATCH /api/v1/classrooms/:id/enrollments/:enrollmentId` — change status.
  - `DELETE /api/v1/classrooms/:id/enrollments/:enrollmentId` — soft (status = DROPPED).

### Assignments module
- [ ] Endpoints:
  - `GET /api/v1/classrooms/:id/assignments?type=&since=&until=&cursor=&limit=`.
  - `POST /api/v1/classrooms/:id/assignments` — body validates `topicId` is in the classroom's syllabus if present.
  - `GET /api/v1/assignments/:id`, `PATCH`, `DELETE`.
  - `POST /api/v1/assignments/:id/publish`, `/unpublish`.
  - `POST /api/v1/assignments/:id/standards` — link learning standards.
  - `POST /api/v1/classrooms/:id/assignments/generate` — AI-generated assignment (enqueues `ai-generation` job feature `assignment-suggestion`).

### Grade categories module
- [ ] CRUD for `GradeCategory` (name, weight, dropLowest, color). `GET /classrooms/:id/grade-categories`. Weights are validated to be > 0; total weight need not equal 100 (UI shows the % each category contributes).

### Learning standards module
- [ ] CRUD for `LearningStandard`. Bulk-import endpoint (e.g., from a curriculum standard JSON).
- [ ] `StandardMastery` is computed on grade events — not a CRUD surface. Read-only: `GET /students/:id/standards` returns mastery levels.

### Grades module
- [ ] Endpoints:
  - `GET /api/v1/classrooms/:id/gradebook?assignmentId?&studentId?` — returns a sparse matrix `{ students: [...], assignments: [...], grades: [...] }` with cursor pagination by student.
  - `POST /api/v1/grades` — body `{ assignmentId, studentId, score, feedback? }`. Transactional with `GradeChangeLog` write when an existing grade is being updated.
  - `PATCH /api/v1/grades/:id` — same `GradeChangeLog` invariant; body requires `reason` enum on update.
  - `POST /api/v1/grades/bulk` — array of `{ assignmentId, studentId, score, feedback? }`; partial-success response; one DB transaction per row to keep failures local.
  - `DELETE /api/v1/grades/:id` — hard delete; logs to `GradeChangeLog`.
- [ ] On every grade change: enqueue a `recompute-risk` job (Phase 6 queue extension) for the affected student.

### Attendance module
- [ ] Endpoints:
  - `GET /api/v1/classrooms/:id/attendance?date=YYYY-MM-DD` — returns roster + status for that day.
  - `POST /api/v1/classrooms/:id/attendance` — body `{ date, entries: [{studentId, status, note?}] }`; upsert; transactional.
  - `GET /api/v1/students/:id/attendance?since=&until=` — per-student history.

### Student notes & communication logs
- [ ] CRUD endpoints. Notes scoped to (classroomId, studentId, teacherId). Communication logs include action items.

### Intervention module
- [ ] Endpoints:
  - `GET /api/v1/classrooms/:id/risk-scores?level=&recomputed=true` — listing.
  - `POST /api/v1/classrooms/:id/risk-scores/recompute` — enqueues a per-classroom `recompute-risk` job (covers all enrolled students).
  - `GET /api/v1/classrooms/:id/interventions`, `POST`, `GET /:id`, `PATCH`, `DELETE`.
  - `POST /api/v1/students/:id/interventions/suggest` — enqueues `intervention-suggestions` AI job; result populates `Intervention` rows with `status: SUGGESTED`.
  - `POST /api/v1/interventions/:id/start`, `/complete`, `/dismiss` — status transitions with timestamp updates.
  - `POST /api/v1/interventions/:id/notes` — add `InterventionNote`.
  - `GET /api/v1/students/:id/learning-goals`, `POST`, `PATCH`, `DELETE`.
  - `POST /api/v1/students/:id/learning-goals/suggest` — AI job.

### Risk scoring service
- [ ] [`backend/src/modules/interventions/risk-scoring.service.ts`](../backend/src/modules/interventions/risk-scoring.service.ts) — port of legacy [`backend/services/risk_service.py`](../backend/services/risk_service.py):
  - `gradeTrendScore` (last 30 days vs prior 30 days; sign + magnitude).
  - `missingWorkScore` (count of grades with `score IS NULL` past due).
  - `attendanceScore` (recent absent %; weighted).
  - `recentPerformanceScore` (last 5 assignments' scores).
  - `aiPredictionScore` (optional AI call — gated by feature flag; otherwise 0).
- [ ] Composite weighted score per architecture §0 — 30/25/20/15/10. Persists `RiskScore` row with sub-scores.
- [ ] Worker `recompute-risk.processor.ts` — runs the calc; if level changed by ≥1 step, emit a `risk-change` event to Socket.io (Phase 9).

### Performance considerations
- [ ] **No N+1**. Every classroom list query that needs counts uses `_count` from Prisma. Gradebook fetches grades by `assignmentId IN (...)` in one round trip.
- [ ] Indexes already in place from Phase 1; add `(studentId, updatedAt DESC)` on `Grade` if missing.
- [ ] Dashboard summary uses Redis-backed cache key `classroom:dashboard:<id>` 60 s TTL. Invalidated on grade/attendance/intervention change via a Prisma middleware or service-level invalidator.

### Tests
- [ ] [`backend/test/classrooms/ownership.e2e-spec.ts`](../backend/test/classrooms/ownership.e2e-spec.ts) — teacher A can't see teacher B's classroom; admin can.
- [ ] [`backend/test/grades/bulk.e2e-spec.ts`](../backend/test/grades/bulk.e2e-spec.ts) — partial success returns per-row results.
- [ ] [`backend/test/grades/change-log.e2e-spec.ts`](../backend/test/grades/change-log.e2e-spec.ts) — every grade update appends `GradeChangeLog` with the right `previousScore`.
- [ ] [`backend/test/interventions/risk-recompute.e2e-spec.ts`](../backend/test/interventions/risk-recompute.e2e-spec.ts) — seed grades+attendance, run recompute, assert score within expected ranges.
- [ ] [`backend/test/attendance/upsert.e2e-spec.ts`](../backend/test/attendance/upsert.e2e-spec.ts) — same date twice updates in place.

## Implementation guidance

- **Ownership is at the service layer**, not the guard. Reason: guards are coarse (auth/role); ownership is per-record. Each service method calls `assertClassroomOwnership(userId, classroomId)` before touching the row. Throws `BusinessException({ status: 403, code: 'FORBIDDEN' })`.
- **Bulk endpoints** return `{ ok: [...], failed: [{input, error}] }`. They never throw on the first failure — too brittle for spreadsheet imports.
- **Score validation**: a Zod refinement that compares `score <= assignment.maxScore` requires a DB read inside the pipe. Easier: validate the basic shape in the pipe, perform the max-score check in the service.
- **AI-generated content for interventions/goals** writes rows with a `aiRationale` field; the FE highlights AI-origin rows visually (Phase 16).
- **Grade change log granularity**: log every update; do not collapse rapid edits (one teacher correcting a typo three times = 3 rows). The volume is fine.
- **`recompute-risk` job idempotency**: keyed by `(classroomId, studentId)` — duplicates collapse into a single execution if enqueued within a debounce window.
- **CSV import** is a known security risk (formula injection in Excel). Sanitize on export side (Phase 18); on import, treat as plain text and validate columns.

## Success criteria (verification commands)

```bash
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -d '{"email":"t@example.com","password":"GoodPass!2345"}' -H 'content-type: application/json' | jq -r .accessToken)

# Create classroom
C=$(curl -s -X POST http://localhost:3001/api/v1/classrooms -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"name":"5A Math","subject":"Math","gradeLevel":"5","academicYear":"2026"}' | jq -r .id)

# Bulk students
curl -s -X POST http://localhost:3001/api/v1/students/bulk -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d "{\"classroomId\":\"$C\",\"students\":[{\"fullName\":\"Aliya\"},{\"fullName\":\"Bek\"}]}" | jq

# Assignment
A=$(curl -s -X POST http://localhost:3001/api/v1/classrooms/$C/assignments -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"title":"Quiz 1","type":"QUIZ","maxScore":20}' | jq -r .id)

# Bulk grades
S1=$(curl -s -H "Authorization: Bearer $ACCESS" "http://localhost:3001/api/v1/students?classroomId=$C" | jq -r '.data[0].id')
S2=$(curl -s -H "Authorization: Bearer $ACCESS" "http://localhost:3001/api/v1/students?classroomId=$C" | jq -r '.data[1].id')
curl -s -X POST http://localhost:3001/api/v1/grades/bulk -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d "[{\"assignmentId\":\"$A\",\"studentId\":\"$S1\",\"score\":18},{\"assignmentId\":\"$A\",\"studentId\":\"$S2\",\"score\":15}]" | jq

# Recompute risk
curl -s -X POST http://localhost:3001/api/v1/classrooms/$C/risk-scores/recompute -H "Authorization: Bearer $ACCESS" | jq

# Tests
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not build the gradebook UI. Phase 16 owns it.
- Do not build eMaktab sync. Phase 11 / a later integrations phase.
- Do not build Google Classroom sync. Out of scope.
- Do not optimize the gradebook query for >500 students. Real concern in v2.

## Handoff to next phase

After this phase:
- Every gradebook-adjacent API works behind the bearer token, all owned by a teacher, all paginated.
- Risk recomputation runs as a job.
- AI-driven intervention suggestions populate `Intervention` rows.

Phase 9 picks up here and adds the realtime gateway (Socket.io + Redis adapter) that ClassScribe and live job progress will use.
