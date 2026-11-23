# Railway idle mode: investigation and operations

## Confirmed baseline, 1 November 2026

Inspected the authenticated Railway project **Ustoz Yordamchisi V2**, production.
The running backend deployment was `908ad6b4-d5c3-4b27-bf4b-73e60b68462b`.

* The deployed manifests have `sleepApplication=true` for backend, frontend,
  Postgres, Redis, and AI. This is the setting on the deployed containers, not
  just an unapplied dashboard edit. Each service has one replica and no Railway cron.
* Backend: `WORKER_MODE=both`; Sentry, OTLP, and Loki exporters unset. AI was already
  `SLEEPING`; backend, Postgres, and Redis were `SUCCESS` (running).
* At 22:05 Tashkent, `/proc/net/tcp{,6}` showed **11 established Postgres sockets,
  96 Redis sockets, and no inbound browser sockets**. No other outbound destinations
  appeared in that snapshot.
* At 22:06, a 35-second `/proc/net/dev` sample measured **321 outbound packets /
  76,197 bytes** on `railnet0`, despite no browser connections. Redis commandstats
  increased by 76 `XREAD`, 62 `BZPOPMIN`, 72 `EVALSHA`, and 16 `SCAN` calls.
  Diagnostic clients were connected during this baseline sample.
* Postgres showed 11 existing idle clients plus the diagnostic query. Queue counts
  showed no active or waiting jobs, seven delayed scheduled jobs, and ten retained
  failed jobs. No jobs or records were deleted for this investigation.

The sources of recurring traffic were BullMQ's blocking reads, lock/stalled checks,
two QueueEvents readers per queue, the metrics collector every **30 seconds**, and
minute/hour/day scheduled jobs. Each QueueEvents caller also leaked its original
Redis duplicate, because BullMQ duplicates a supplied client again. The idle
Postgres pool and Socket.IO pub/sub connections stayed open indefinitely.
* Static outbound IP gateway queries returned empty lists for backend, Postgres,
  and Redis. Static egress is not the cause in this project. The backend originally
  had no Railway readiness path; the approved rollout added `/api/v1/health/ready`
  with a 120-second deployment timeout.

## Switch and supported deployment

Set **`IDLE_MODE_ENABLED=true` on the backend**, with `WORKER_MODE=both` and **one
combined API/worker replica**. Redeploy. Default is `false`; no frontend build-time
flag, migration, session reset, queue-wide pause, or database setting change is needed.
`IDLE_TIMEOUT_MS` optionally changes the default two-minute grace period (minimum
10 seconds). The browser's activity interval adapts to shorter custom grace periods.

The backend rejects enabled idle mode on an API-only process. Do not enable this
mode in a deployment with independent workers or multiple replicas: those workers
have independent traffic and user activity, and require a shared coordinator or
an external wake mechanism. Database/Redis volumes and persistence remain intact.

## Behavior and data guarantees

Visible, signed-in tabs announce activity, including users whose saved Auth.js
session predates this deployment. Ordinary sockets close when the tab is hidden
or leaves the page, and reconnect with fresh scoped tokens on return. ClassScribe
recording and paused live sessions keep their socket and audio backlog.

After the grace period, the backend stops metrics and **locally** pauses workers.
Jobs already running retain locks and are allowed to finish without a forced
timeout. HTTP requests and socket messages hold work leases; an audio chunk still
being saved after a socket disconnect also holds a lease. A returning request during
the drain can use the open connections immediately and cancels suspension.

Only after draining does the backend stop event readers, finish notification
writes, disconnect worker/producer/pub-sub/shared Redis clients, and disconnect
Prisma. Permission and feature-flag subscribers also disconnect; their in-memory
caches clear on wake to account for invalidations missed while idle. Queue contents,
repeat schedules, failed-job retention, Redis sessions,
refresh tokens, cookies, and application records are preserved. An operator's
existing local worker pause and global queue pauses are not undone.

On return, the first API request wakes dependencies **before** throttling and auth
access Redis/Postgres. Concurrent requests share one wake. Listener stream cursors
survive idle so completions are not skipped. Connections are retried with a bounded
cold-wake window; writes and transactions are never automatically replayed. A
temporary wake failure returns 503, not an invalid-session response. Token refresh
first retries a readiness **GET**, then sends its one-time POST once. Temporary
refresh errors keep the encrypted session cookie; genuine 401/403 rejection still
requires login.

## Measurement and Railway limitations

[Railway's Serverless documentation](https://docs.railway.com/deployments/serverless)
defines inactivity using outbound packets, including private dependency traffic.
Its current documented sampling puts native sleep about **5–10 minutes after the
last outbound packet**. The app's idle grace is additional. The public networking
graph does not display private traffic. Serverless changes require a new container.
The first wake request can return 502; static outbound IPs can interfere with sleep.

Application `state=idle` proves resources were released; it does **not** prove
Railway has stopped the container. Confirm `SLEEPING` with `railway status --json`
or the dashboard. Control-plane status polling does not hit the app. Do not poll
readiness, runtime config, DB clients, Redis INFO, or uptime URLs during the quiet
window: replies and dependency checks can restart the native sleep timer.

For a short socket/packet check while the container is running:

```sh
railway ssh -s backend -- node scripts/idle-diagnostics.mjs 35
```

The default script reads only `/proc`; `--dependencies` deliberately opens clients
and invalidates a quiet-window measurement. SSH itself is also an observation
intervention: finish it, then start a fresh quiet window. It prints only aggregate
counts, never connection credentials, tokens, SQL text, or user records.

Sleeping processes cannot run cron jobs, consume new external queue messages, or
renew credentials on a timer. Existing delayed/retry/scheduled jobs resume when a
user wakes the backend. BullMQ repeat schedules do not backfill every missed cron
occurrence. If timely unattended work is required, keep continuous workers or use
an external scheduled HTTP wake; the extra wakes reduce sleep savings. A separate
worker, DB admin tab, monitoring scraper, or configured telemetry exporter can
keep a dependency/service awake independently. This mode does not disable those
external systems. Long-lived recordings intentionally prevent sleep.

## Tests and rollback

The local isolated stack is `infrastructure/docker-compose.test.yml`, Postgres
`127.0.0.1:55432/ustoz_test`, Redis `127.0.0.1:56379`. Idle integration tests refuse
other database addresses. Never point existing test-reset helpers at production.

Focused tests cover transition races, long tasks, concurrent wake, failure recovery,
real BullMQ drain/resume with queued/delayed data and Redis session retention,
event-cursor replay, full API pool release and saved bearer/cookie authentication,
browser visibility/recording, and one-time refresh safety.

The 12 backend idle tests and 16 frontend activity/refresh/client tests passed.
The full API integration test asserts that every application Redis connection and
Postgres client disappears during idle (observer-only counts remain), then verifies
the existing bearer and rotating refresh cookie. Both TypeScript checks passed.
An existing queue retry regression stops in fixture setup because its unscoped
`aiUsageEvent.deleteMany()` violates the pre-existing tenant-proxy requirement;
the job itself is not reached. That unrelated fixture was not changed.

**Rollback:** set **`IDLE_MODE_ENABLED=false` on the backend and redeploy**. All
background work starts normally from the same queues and data. Frontend clients
read the backend switch again on page return; no logout, rebuild, migration undo,
Redis flush, queue resume command, or record restoration is required. Native
Railway Serverless may remain enabled; continuous workers normally keep it awake.
Retain the previous successful Railway deployment as a code-level fallback.

## Production verification

The initial approved backend deployment was `c06e11db-043c-4688-92dd-c41755ac3b77`;
frontend is `d9bb4cc0-c59a-4597-a8b0-b0693861e989`. Both reached `SUCCESS`.
Backend `IDLE_MODE_ENABLED=true`; grace remains the default 120 seconds. The
frontend build needed Next.js build-worker and memory optimizations in its
constrained container; framework telemetry is disabled in the frontend image.
No runtime features or type checks were disabled to complete the build.

A labelled temporary verification user was created through the normal registration
API, then signed in through the frontend credentials callback. Its encrypted Auth.js
cookie was saved locally before the frontend deployment switched, and will be
reused through sleep/wake and rollback. Test secrets are in a gitignored local file
and are not printed or included in this report. Cleanup is restricted to that exact
test identity; existing user sessions and application records are untouched.

The pre-rollout production snapshot had five users, zero lesson plans, zero class
sessions, seven delayed jobs, ten retained failed jobs, and no active/waiting jobs.
Native sleep, cold wake, and rollback observations follow below after completion.

At 23:37:41 Tashkent the backend logged `draining → suspending → idle` after
the two-minute grace from the test login. Prisma and Redis disconnected. The
23:37:57–23:38:32 `/proc` sample showed **zero established outbound TCP
connections, zero packets, and zero bytes on `railnet0`**. Loopback health checks
continued, confirming that local liveness checks do not reopen dependencies.
Compared with the baseline 321 outbound packets in 35 seconds, this verifies
that the application-generated sleep blockers were removed. The SSH observation
ended at 23:38:32; a fresh native quiet window began afterward.

At 23:47:28 Tashkent, Railway reported Postgres and Redis `SLEEPING` with
`deploymentStopped=true`; frontend and AI were also sleeping. At **23:48:35**,
the backend was also `SLEEPING` / stopped. **All five services were asleep**.
This is Railway's actual deployment state, independently of application `idle`.
Control-plane status and log queries were used during the quiet window; the
application, database, and Redis were not polled. The saved session is allowed
to pass its access-token expiry before the first return request.

At **23:51:24 Tashkent**, the unchanged saved Auth.js cookie returned a valid
session in **6,587 ms** after its access token expired at 23:50:40. The normal
flow woke the frontend/backend/Postgres/Redis, checked readiness, and performed
one successful refresh POST. The new bearer then returned `/users/me` **200**
in **541 ms**, with the same test-user identity; application state was active.
Postgres logs confirmed it had shut down at 23:47:15 and was ready again at
23:51:21. Redis reloaded its persisted RDB and accepted connections. An overdue
scheduled admin job completed after wake. A read-only queue snapshot still showed
all seven delayed jobs and ten retained failed jobs, with none active/waiting.

Redis's initial cold-start refusal produced transient retry logs from the parallel
BullMQ clients before Redis became ready; the requests and saved session recovered.
Railway's per-replica log rate limit dropped some repetitive startup lines. This
does not imply a failed refresh or missing queue data, but is an observability
limitation during the brief cold dependency startup.

The 13 existing login, refresh, logout, and health regression tests also passed on
the isolated local stack. Together with the focused tests, 41 selected tests passed.

The one-setting rollback deployed the same backend as
`4be99db9-2469-46b0-932b-637768ea8e1c` with **`IDLE_MODE_ENABLED=false`**.
Readiness passed, scheduled jobs and the 30-second metrics collector kept running,
and `/runtime/config` reported `idleModeEnabled:false, state:"disabled"`.
The same saved Auth.js session remained valid (200), and `/users/me` remained 200.
A 23:54:19–23:54:54 sample, more than two minutes after startup, showed 76 Redis
connections, two Postgres connections, and **294 outbound packets / 73,180 bytes**.
This confirms continuous background processing returned with just that setting.
The flag was then restored to `true` with the same-source redeploy.

The final backend deployment, **`14cf839f-f89d-4e2d-84e2-6e301bcdea01`**, reached
`SUCCESS` with the readiness path preserved. At 23:56:36 Tashkent, the same saved
session again returned 200 and `/users/me` returned 200;
`/runtime/config` confirmed **`idleModeEnabled:true`**. This is the final setting.

At 23:56:44, cleanup verified the temporary user's exact ID, labelled email, and
profile before deleting that one test identity and its two test sessions. Only
its known Redis session/refresh keys were removed. Local test credentials and
cookies were then removed from the gitignored verification file. Final production
counts matched the baseline: **five users, zero lesson plans, zero class sessions,
seven delayed jobs, ten failed jobs, zero active/waiting jobs**. No existing user,
queued/delayed/failed job, volume, schema, or application record was removed.

Deployment sources were uploaded from this workspace with Railway CLI. The source
changes are available here for review and should be included in the next Git-based
deployment; deploying an older Git revision would replace these uploaded changes.

At **23:58:35 Tashkent**, the restored deployment again logged
`draining → suspending → idle`, closed Redis, and disconnected Prisma. Its final
Railway manifest still has Serverless enabled and the readiness path configured.
The final cleanup used only control-plane reads after this point, leaving the
normal native sleep window undisturbed. Actual native sleep and cold wake were
already verified in the earlier cycle; the final state is application-idle with
`IDLE_MODE_ENABLED=true`.
