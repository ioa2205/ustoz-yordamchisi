# Phase 19 — Testing Pass (Unit, API integration, E2E, Coverage)

> Token cost: **medium** (~40–60k). Most of the work is filling gaps, not novel design.

## Prerequisites
- Phases completed: 0–18.

## Context for fresh session

Every phase shipped its own tests. Coverage is uneven; some critical surfaces (auth refresh rotation, gradebook bulk paste) are well covered, others (intervention drag/drop, calendar Google sync) are thin. This phase brings coverage to a target floor, adds the E2E happy-path suite, configures coverage gates in CI.

## Goal
- **Backend** unit + integration tests ≥ 80 % line coverage, ≥ 70 % branch.
- **Frontend** unit + component tests ≥ 70 % line.
- **Playwright** E2E covers the 10 golden paths (listed below) against a fully-stacked test environment.
- CI fails on coverage drop > 2 % between PRs.

## Deliverables (checklist)

### Backend testing infrastructure
- [ ] [`backend/vitest.config.ts`](../backend/vitest.config.ts) — coverage via `v8`, thresholds defined.
- [ ] [`backend/test/helpers/test-db.ts`](../backend/test/helpers/test-db.ts) — per-test DB schema clone via `prisma migrate deploy` against a unique schema; helper to reset between tests by truncating tables in dependency order.
- [ ] [`backend/test/helpers/test-redis.ts`](../backend/test/helpers/test-redis.ts) — per-test Redis prefix to avoid cross-test bleed.
- [ ] [`backend/test/helpers/auth.ts`](../backend/test/helpers/auth.ts) — `loginAs(role)` issuing a real JWT for tests.
- [ ] [`backend/test/helpers/mocks/`](../backend/test/helpers/mocks/) — mock AI service, mock R2, mock Eskiz, mock Resend.

### Backend test gaps to fill
- [ ] AI gateway: budget exceeded, retries, content filter, invalid output.
- [ ] Files: signed URL expiry; key-prefix ownership.
- [ ] Interventions: each risk sub-score formula, weighting math.
- [ ] Calendar: time zone handling, recurring events (if shipped — otherwise note as v2).
- [ ] Class scribe: consent versioning, revocation, chunk-ordering tolerance.
- [ ] Admin: pagination, CSV export streaming.

### Frontend testing infrastructure
- [ ] [`frontend/vitest.config.ts`](../frontend/vitest.config.ts) — jsdom environment, MSW for API mocking.
- [ ] [`frontend/test/setup.ts`](../frontend/test/setup.ts) — MSW server bootstrap, mocked Auth.js session, mocked Socket.io client.
- [ ] Component tests for: AppButton, FormField, DataTable, ErrorState, CommandPalette, RiskBadge, ClassScribe TranscriptView.
- [ ] Hook tests for: useJob (both transport paths), useInfiniteCursor pagination, useOptimisticToggle.

### E2E (Playwright) golden paths
- [ ] [`e2e/`](../e2e/) — new top-level folder; pnpm package `e2e`. Reuses backend + frontend already running via `docker compose -f infrastructure/docker-compose.test.yml up -d` (a sibling compose that brings up full stack plus a seeded DB).
- [ ] Scenarios:
  1. **Register → onboard → dashboard**: new user signs up, completes onboarding, lands on dashboard with empty state.
  2. **Generate lesson plan**: from dashboard quick action; assert the editor opens with content.
  3. **Refine lesson plan**: change wording via AI; assert diff preview; accept; update visible.
  4. **Create classroom + enroll**: from classrooms list; bulk-add 3 students; assert roster.
  5. **Enter grades**: bulk-paste 3 grades; assert visible; trigger reason modal on edit.
  6. **Take attendance**: toggle 3 statuses; verify in DB via API check.
  7. **ClassScribe end-to-end with mocked AI**: start session → upload pre-recorded audio → end → see summaries.
  8. **Connect Google Calendar** (mocked OAuth): see events appear.
  9. **Logout → forgot password → reset → login**.
  10. **Admin moderates a contact message**: superadmin user marks unread → read.

### Coverage gates
- [ ] CI workflow runs all suites, uploads coverage to Codecov (or stores JSON locally for free-tier). Comments on PRs with diff.
- [ ] Hard fail thresholds: backend 75 % lines / 65 % branches; frontend 65 % lines.

### Performance smoke tests
- [ ] [`e2e/performance/`](../e2e/performance/) — Lighthouse + a simple load-test harness (k6) hitting `/api/v1/health`, `/auth/login`, `/lessons` with 50 VUs for 1 minute. Stretch: same against `/scribe/sessions/:id/audioChunk` to verify the gateway holds up.

### Linting / style
- [ ] Run `pnpm lint` across all workspaces; fix any drift accumulated through the phases.

## Implementation guidance

- **Per-test DB schema** is the safest isolation. It's slower than transaction rollback per test but avoids the FK/cascade puzzles. Acceptable for a CI budget of ~5–10 min.
- **MSW + real backend in E2E**: keep a clear separation. MSW is for unit/component tests; E2E uses a real backend with mocked external services.
- **Snapshot tests** are forbidden for component visuals; they rot. Use targeted assertions.
- **Don't chase 100 % coverage.** Some defensive branches (`if (!user) throw`) are noise; spend the time on integration tests instead.
- **Flake budget**: zero. If a test flakes, fix it before merging.

## Success criteria (verification commands)

```bash
# Backend full suite
pnpm --filter backend test --coverage
# Read coverage/coverage-summary.json; lines ≥ 80, branches ≥ 70.

# Frontend
pnpm --filter frontend test --coverage

# E2E
docker compose -f infrastructure/docker-compose.test.yml up -d
pnpm --filter e2e test

# Performance smoke
k6 run e2e/performance/smoke.js
# Assert p95 < 500ms for /health, /login.
```

## Anti-goals
- Do not refactor production code in this phase except for tiny test-friendly hooks.
- Do not add new features.

## Handoff to next phase
Coverage gates enforced; E2E golden paths green. Phase 20 wires real observability.
