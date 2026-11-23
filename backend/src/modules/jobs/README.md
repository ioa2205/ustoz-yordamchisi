# Jobs module

BullMQ-backed queue layer. Producers run inside the API process; processors
run inside the worker process. One Docker image, two entrypoints, selected by
`WORKER_MODE`.

For a single combined Railway API/worker, `IDLE_MODE_ENABLED=true` pauses local
workers and releases connections after users leave. Active jobs drain; queued and
delayed jobs remain in Redis. Disable with `IDLE_MODE_ENABLED=false` and redeploy.
See [idle mode and verification](../../../../docs/railway-idle-investigation.md)
for background scheduling limits, sleep tests, and rollback.

## Modes

| `WORKER_MODE` | HTTP listener | Producers | Processors | Used by             |
| ------------- | ------------- | --------- | ---------- | ------------------- |
| `off`         | ✓             | ✓         | ✗          | `ta-api` Fly app    |
| `on`          | ✗             | ✓         | ✓          | `ta-worker` Fly app |
| `both`        | ✓             | ✓         | ✓          | Local dev + tests   |

Producers always register so the worker can chain jobs (Phase 11+ uses this
for retry-on-completion flows).

## Adding a new queue

1. **Define the data shape** in [`queues.ts`](./queues.ts):
   - Add a member to `QueueName`.
   - Add a typed interface (`{ requestId, userId, ...feature fields }`) and
     add it to the `JobDataByQueue` map.
   - Add an entry to `QUEUE_POLICIES` with `concurrency` + `jobOptions`.
2. **Producer** under [`producers/`](./producers/): inject the queue, expose a
   typed `enqueue(...)`. Always pass a `requestId` (generate via `ulid()` if
   the caller didn't supply one).
3. **Processor** under [`processors/`](./processors/): extend `WorkerHost`,
   decorate with `@Processor(QueueName.X, { concurrency: N })`. Report
   progress via `job.updateProgress`.
4. **Register both** in [`jobs.module.ts`](./jobs.module.ts) (`PRODUCERS` and
   `PROCESSORS` arrays).
5. **Add an e2e spec** under `backend/test/jobs/` modelled on
   `lesson-plan.queue.e2e-spec.ts`.

## Local development

```bash
WORKER_MODE=both pnpm --filter backend dev
```

Both producers and processors run in-process. Redis must be reachable at
`REDIS_URL`.

## Running the API and worker separately (prod-like)

```bash
# API only — enqueues, never consumes
WORKER_MODE=off pnpm --filter backend dev

# Worker only — consumes, no HTTP
WORKER_MODE=on node backend/dist/main.worker.js
```

## Inspecting production

The worker Fly app (`ta-worker`) shares Redis with the API. To inspect a job:

```bash
fly ssh console -a ta-worker
# Inside the container:
node -e 'const {Queue}=require("bullmq");const q=new Queue("ai-generation",{connection:{url:process.env.REDIS_URL}});q.getJob("01J...").then(j=>console.log(JSON.stringify(j,null,2))).then(()=>q.close())'
```

A future admin panel (Phase 14+) ships a proper UI on top of this.

## Draining a queue safely during deploy

Fly's grace period for `ta-worker` is set to 90 s (`kill_timeout = 90` in
`fly.toml`). On SIGTERM:

1. The Nest `OnApplicationShutdown` hook closes each BullMQ worker.
2. Worker `close()` stops pulling new jobs and waits up to the queue's
   `lockDuration` for currently-active jobs to finish.
3. Once all workers report closed, the process exits 0.

If a job is taking longer than 90 s, Fly sends SIGKILL — BullMQ marks it as
stalled on the next attempt, and the standard retry policy re-runs it.

To pause a queue before a deploy (no new jobs picked up; producers keep
enqueuing):

```bash
# From any node with REDIS_URL set:
node -e 'const {Queue}=require("bullmq");const q=new Queue("ai-generation",{connection:{url:process.env.REDIS_URL}});q.pause().then(()=>q.close())'
```

After deploy: `q.resume()`.

## Dead letters

BullMQ retains failed jobs for 30 days (configured in `QUEUE_POLICIES`). The
`JobBookkeepingService` increments `bullmq_dead_letter_total{queue,reason}` on
every failure event; Phase 11's observability surfaces it as a Prometheus
counter. The admin panel (Phase 14+) ships a "retry from dead letter" UI.
