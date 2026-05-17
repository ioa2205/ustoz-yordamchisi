# Phase 6 — Background Jobs (BullMQ)

> Token cost: **medium** (~40–60k).

## Prerequisites
- Phases completed: 0–5.
- Required env vars: `REDIS_URL`. Add `WORKER_CONCURRENCY` (default 4).
- Required services: Redis 7 (already running).

## Context for fresh session

The backend has AI gateway working synchronously (Phase 5). At our peak (1k concurrent users firing AI calls) this would tie up NestJS workers for ~30s per call. Architecture reference: §6 (AI service), §11 (observability), §13 (deployment topology — workers run as their own Fly app sharing the backend Docker image).

This phase introduces BullMQ: a queue layer between the HTTP handler and the AI service, with a separate worker process consuming jobs. The lesson-plan endpoint changes shape: it returns `{ jobId, status: 'queued' }` immediately; the frontend polls `GET /jobs/:id` or subscribes via Socket.io (Phase 9) for completion.

## Goal
- A `jobs` module hosts BullMQ producers + workers, with queues: `ai-generation`, `email`, `export`, `sync-emaktab`, `sync-google-calendar`.
- The lesson-plan endpoint now enqueues an `ai-generation` job and returns `{ jobId }`. Worker runs Phase 5's AI client, persists the result (`LessonPlan` row — wait, that's Phase 7; for now persist to a generic `AiJobResult` table or just the `AiUsageEvent` payload).
- A `GET /api/v1/jobs/:id` endpoint returns the job status and result.
- Dead-letter queue + retry policy + Sentry-style breadcrumb logging.
- The worker can run in-process during local dev (env flag) or as a separate process in prod.

## Deliverables (checklist)

- [ ] [`backend/package.json`](../backend/package.json) — add `bullmq@^5`, `ioredis@^5` already present.
- [ ] [`backend/src/modules/jobs/jobs.module.ts`](../backend/src/modules/jobs/jobs.module.ts) — registers each queue with shared Redis connection. Exports `JOB_QUEUES` injection tokens.
- [ ] [`backend/src/modules/jobs/queues.ts`](../backend/src/modules/jobs/queues.ts) — `enum QueueName` and a typed `JobData` discriminated union: `AiGenerationJob`, `EmailJob`, `ExportJob`, `SyncEmaktabJob`, `SyncGoogleCalendarJob`. Each carries `requestId`, `userId`, plus feature-specific fields.
- [ ] [`backend/src/modules/jobs/producers/`](../backend/src/modules/jobs/producers/) — one producer service per queue, exposing typed `enqueue(...)`. Producers do not know workers exist.
- [ ] [`backend/src/modules/jobs/processors/`](../backend/src/modules/jobs/processors/) — one `*.processor.ts` per queue, using `@OnQueueEvent` or `Processor` decorators from `@nestjs/bullmq`. Processors run only in `WORKER_MODE=on`.
- [ ] [`backend/src/modules/jobs/jobs.controller.ts`](../backend/src/modules/jobs/jobs.controller.ts) — `GET /api/v1/jobs/:id` returns:
  ```json
  {
    "id": "...",
    "name": "ai-generation:lesson-plan",
    "status": "queued|active|completed|failed|delayed",
    "progress": 0,
    "result": null,
    "error": null,
    "createdAt": "...",
    "startedAt": null,
    "finishedAt": null
  }
  ```
  - Authorization: caller must be the original enqueuer (or admin). Enforced via `userId` stored on job opts.
- [ ] [`backend/src/main.ts`](../backend/src/main.ts) — add the `WORKER_MODE` branch:
  - `WORKER_MODE=off` (default for the API app): registers producers, skips processor registration.
  - `WORKER_MODE=on` (the worker Fly app): registers producers AND processors. **Producers also work in worker mode** so the worker can chain jobs.
  - `WORKER_MODE=both` (dev convenience): everything in-process.
- [ ] [`backend/src/main.worker.ts`](../backend/src/main.worker.ts) — an alternative entry point that boots without HTTP, only the worker. Used by the `ta-worker` Fly app. `CMD ["node","dist/main.worker.js"]` in the worker Dockerfile target.
- [ ] [`backend/Dockerfile`](../backend/Dockerfile) — single image, two CMDs selectable via `WORKER_MODE`. Or two stages, one per entrypoint — cleaner; pick this.
- [ ] [`backend/src/modules/jobs/job-bookkeeping.service.ts`](../backend/src/modules/jobs/job-bookkeeping.service.ts) — listens for `completed`, `failed`, `stalled` events from each queue and writes structured logs + metrics. Increments `bullmq_dead_letter_total` for jobs that exhausted retries.
- [ ] [`backend/src/modules/jobs/processors/ai-generation.processor.ts`](../backend/src/modules/jobs/processors/ai-generation.processor.ts) — pulls a job, branches by `feature` (lesson-plan, resource, etc.), calls `AiGatewayService.lessonPlan(...)` (or sibling), persists result. Reports progress (`job.updateProgress`) at: 10 % (enqueued → started), 50 % (AI call complete), 90 % (result persisted), 100 % (final).

### Queue policies
- [ ] `ai-generation`: 5 attempts, exponential backoff 1s/4s/16s/64s/256s. Job timeout 120s. Concurrency 4 per worker.
- [ ] `email`: 5 attempts, fixed 30s backoff. Concurrency 10.
- [ ] `export`: 2 attempts (large, expensive). Concurrency 1 (avoid DB hot spots).
- [ ] `sync-emaktab`: 3 attempts, exponential 1m/5m/15m. Concurrency 2.
- [ ] `sync-google-calendar`: same as emaktab.

### Dead-letter queue
- [ ] BullMQ doesn't have a first-class DLQ, but it has `failed` job retention. We retain failed jobs for 30 days, surface them in the admin panel (Phase 14+), and provide a "retry from dead letter" endpoint admin-only.
- [ ] `bullmq_dead_letter_total{queue, reason}` counter incremented in the failure handler.

### Observability hooks
- [ ] On `active`: log `{event:'job.started', queue, name, jobId, attempts, requestId}`. Increment `bullmq_active_jobs{queue}` gauge.
- [ ] On `completed`: log + duration histogram `bullmq_job_duration_ms{queue,status:'success'}`.
- [ ] On `failed`: log with error code + stack; histogram with `status:'fail'`.
- [ ] On `stalled`: warn + counter.

### Tests
- [ ] [`backend/test/jobs/lesson-plan.queue.e2e-spec.ts`](../backend/test/jobs/lesson-plan.queue.e2e-spec.ts) — runs API + worker `both` mode against test Redis. Enqueue, poll `/jobs/:id` until `completed`, assert result shape.
- [ ] [`backend/test/jobs/retry.e2e-spec.ts`](../backend/test/jobs/retry.e2e-spec.ts) — AI client stub returns `503` twice then succeeds; assert job completes on 3rd attempt and that 3 attempts are recorded.
- [ ] [`backend/test/jobs/dead-letter.e2e-spec.ts`](../backend/test/jobs/dead-letter.e2e-spec.ts) — AI client stub always fails; assert job ends in `failed` after configured attempts; assert counter incremented.

### Documentation
- [ ] [`backend/src/modules/jobs/README.md`](../backend/src/modules/jobs/README.md) — how to add a new queue (steps), how to test locally, how to inspect production via the Fly worker app, how to drain a queue safely during deploy.

## Implementation guidance

- **`@nestjs/bullmq`** is the official integration; use it. It wires up DI for producers and consumers.
- **Why a separate worker process**: API processes are sized for HTTP throughput; workers are sized for CPU+IO of jobs. They scale on different signals.
- **The lesson-plan endpoint change** is breaking from the FE's perspective. Phase 7 will adjust the FE; this phase keeps the synchronous endpoint behind a `?sync=true` query param for backward compat during the transition.
- **Idempotency**: every enqueue includes a `requestId`. The processor reads it; if a row with the same `requestId` already exists in `AiUsageEvent` with `success=true`, return early (the retry was a duplicate). This protects against worker crashes after AI success but before DB commit.
- **Graceful shutdown**: BullMQ worker `close()` waits for active jobs. Wire it to `app.enableShutdownHooks()`. Fly sends SIGINT then SIGKILL after the configured grace period — set Fly grace to 90 s.
- **Don't enqueue inside DB transactions**. Transaction commits and BullMQ writes are separate stores; an enqueue followed by a transaction rollback is a dangling job. Always `await tx.commit; await queue.add`.
- **Job authorization**: when a user GETs `/jobs/:id`, check `userId` stored on `job.data.userId`. Admin role bypasses.
- **Progress reporting** is a UX win for the FE; emit it generously.

## Success criteria (verification commands)

```bash
# Run API + worker in 'both' mode for local
WORKER_MODE=both pnpm --filter backend dev &
sleep 3

# Enqueue
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -d '{"email":"t@example.com","password":"GoodPass!2345"}' -H 'content-type: application/json' | jq -r .accessToken)
JOB=$(curl -s -X POST http://localhost:3001/api/v1/ai/lesson-plan -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' -d '{"subject":"Math","gradeLevel":"5","topic":"fractions"}' | jq -r .jobId)
echo "Job: $JOB"

# Poll
for i in {1..30}; do
  STATUS=$(curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/jobs/$JOB | jq -r .status)
  echo "$i: $STATUS"
  [ "$STATUS" = "completed" ] && break
  sleep 1
done

# Result
curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/jobs/$JOB | jq .result | head

# Worker-only mode (simulate prod)
WORKER_MODE=off pnpm --filter backend dev &
WORKER_MODE=on node backend/dist/main.worker.js &
# Repeat the enqueue + poll above; the API enqueues, the worker processes.

# Tests
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not implement email sending. Phase 11 (notifications) supplies the `EmailJob` processor body. This phase ships the queue + an empty handler that logs and returns.
- Do not implement exports. Same — queue + stub. Phase 14+/18 fills in.
- Do not implement Google Calendar/Emaktab sync bodies. Phases 8+/integration adds them.
- Do not introduce a dedicated job-status UI. Admin polling via Swagger is fine for this phase.
- Do not couple Socket.io to job status here. Phase 9 wires the realtime side.

## Trade-offs

- **BullMQ over Temporal/Inngest/Trigger.dev**: simplicity. Redis is already in our stack; BullMQ is mature and free; managed alternatives add cost and a third-party dependency. We accept the manual orchestration in exchange for control.
- **Single image, two entrypoints**: easier than maintaining two images. The downside is that worker pulls include the HTTP server it never uses. ~30 MB of dead code is acceptable.
- **No saga pattern**: jobs are atomic. Multi-step workflows decompose into sequential job enqueues. Sufficient for v1.

## Handoff to next phase

After this phase:
- `POST /api/v1/ai/lesson-plan` enqueues a job and returns `{ jobId }`.
- `GET /api/v1/jobs/:id` reports status and result.
- A worker process can run separately and survive API restarts.
- Failure paths persist, retries fire, dead letters surface.

Phase 7 picks up here and builds the actual `LessonPlan`/`Resource`/`Presentation`/`Quiz` domain models + endpoints, persisting AI-generated content into those tables.
