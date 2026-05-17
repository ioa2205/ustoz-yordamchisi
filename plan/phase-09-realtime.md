# Phase 9 — Real-Time Infrastructure (Socket.io Gateway)

> Token cost: **medium** (~40–60k). Most of the work is policy and testing; the code is short.

## Prerequisites
- Phases completed: 0–8.
- Required env vars: `REDIS_URL` (existing). Optionally `SOCKET_IO_ADMIN_USER`, `SOCKET_IO_ADMIN_PASSWORD` for admin UI in dev.

## Context for fresh session

Architecture reference: §7 (real-time architecture). The legacy stack has *no* server-side WebSockets; ClassScribe lives entirely in the browser. The rebuild needs a proper gateway because (a) ClassScribe will stream audio to the server in Phase 10, (b) job progress should push to the FE, (c) presence and notifications belong on a socket, not on polling.

This phase implements only the infrastructure: gateway, auth handshake, Redis adapter, room semantics, presence, two demo namespaces. Domain logic (ClassScribe audio handling) is Phase 10.

## Goal
- A NestJS `realtime` module exposes a Socket.io server with `@socket.io/redis-adapter`.
- Frontend can connect from `localhost:3000` to `localhost:3001` with a short-lived socket token obtained from `POST /api/v1/auth/socket-token`.
- A `/scribe` namespace accepts `joinSession` and emits `presence`/`participantJoined` events.
- A `/jobs` namespace re-emits BullMQ `progress` and `completed` events to the job owner's `user:<userId>` room.
- Multi-node behavior verified locally by running two backend instances on different ports and watching events cross via Redis.

## Deliverables (checklist)

### Dependencies
- [ ] [`backend/package.json`](../backend/package.json) — add `socket.io`, `@nestjs/platform-socket.io`, `@nestjs/websockets`, `@socket.io/redis-adapter`. Frontend (Phase 12) will add `socket.io-client`.

### Realtime module
- [ ] [`backend/src/modules/realtime/realtime.module.ts`](../backend/src/modules/realtime/realtime.module.ts) — provides `RedisAdapterService`, `WsAuthGuard`, namespace gateways.
- [ ] [`backend/src/modules/realtime/redis-adapter.service.ts`](../backend/src/modules/realtime/redis-adapter.service.ts) — bootstraps `createAdapter(pubClient, subClient)` from the existing Redis connection; called by `main.ts` after `app.listen`.
- [ ] [`backend/src/main.ts`](../backend/src/main.ts) — add `app.useWebSocketAdapter(new IoAdapter(app))` plus the Redis adapter init.

### Auth handshake
- [ ] [`backend/src/modules/auth/auth.controller.ts`](../backend/src/modules/auth/auth.controller.ts) — extend with `POST /auth/socket-token`: requires bearer, mints a signed JWT (separate secret `WS_TOKEN_SECRET`, 60 s TTL) containing `{ userId, role, sessionId }`. Returns `{ token, expiresAt }`.
- [ ] [`backend/src/common/guards/ws-auth.guard.ts`](../backend/src/common/guards/ws-auth.guard.ts) — used on the gateway: extracts `socket.handshake.auth.token`, verifies, attaches `socket.data.user`. Rejects connection with `connect_error('UNAUTHORIZED')` on failure.

### Default namespace & `user:<userId>` room
- [ ] [`backend/src/modules/realtime/main.gateway.ts`](../backend/src/modules/realtime/main.gateway.ts) — `@WebSocketGateway({ cors: { ... } })` root. On `connection`, auto-joins `user:<userId>`. Emits `welcome` once.

### Scribe namespace (skeleton; real audio flow Phase 10)
- [ ] [`backend/src/modules/realtime/scribe.gateway.ts`](../backend/src/modules/realtime/scribe.gateway.ts) — namespace `/scribe`. Events:
  - `joinSession({ sessionId })` → returns `ack`. Verifies caller owns the `ClassSession` (or has been granted consent). Joins room `scribe:session:<sessionId>`. Emits `participantJoined` to the room.
  - `leaveSession({ sessionId })` → leaves the room.
  - Future: `audioChunk`, `bookmark`, `endSession` — placeholders that return `not-implemented` in this phase. Phase 10 implements.

### Jobs namespace
- [ ] [`backend/src/modules/realtime/jobs.gateway.ts`](../backend/src/modules/realtime/jobs.gateway.ts) — namespace `/jobs`. Subscribes to BullMQ queue events (`progress`, `completed`, `failed`) and forwards to `user:<userId>` rooms.
- [ ] Each BullMQ producer (Phase 6) sets `opts.parent` or `opts.metadata.userId` so the gateway can route.

### Presence
- [ ] [`backend/src/modules/realtime/presence.service.ts`](../backend/src/modules/realtime/presence.service.ts) — keeps a TTL-keyed Redis SET `user:<userId>:devices` (sid → expiry). `getPresence(userId): { online, lastSeen, devices }`. Updated on connect/disconnect.
- [ ] Exposed via `GET /api/v1/users/:id/presence` (TEACHER role required).

### Rate limiting on socket
- [ ] [`backend/src/modules/realtime/throttle.interceptor.ts`](../backend/src/modules/realtime/throttle.interceptor.ts) — sliding window per `userId` per event name in Redis. Defaults: `joinSession` 10/min, `audioChunk` will be 50/sec in Phase 10. Reject with `error('RATE_LIMITED')`.

### Lifecycle & graceful shutdown
- [ ] On SIGTERM, the gateway calls `io.disconnectSockets(true)` after draining a 10 s grace period.

### Tests
- [ ] [`backend/test/realtime/connect.e2e-spec.ts`](../backend/test/realtime/connect.e2e-spec.ts) — connect without token → rejected; with valid token → `welcome` received; with expired token → rejected.
- [ ] [`backend/test/realtime/multi-node.e2e-spec.ts`](../backend/test/realtime/multi-node.e2e-spec.ts) — spawn two backend instances on different ports, join the same room from a client on each; emit an event on node 1; assert delivery on node 2. Requires Redis.
- [ ] [`backend/test/realtime/job-progress.e2e-spec.ts`](../backend/test/realtime/job-progress.e2e-spec.ts) — enqueue a fake job, listen on `/jobs` namespace, assert `progress` + `completed` events arrive.
- [ ] [`backend/test/realtime/scribe-auth.e2e-spec.ts`](../backend/test/realtime/scribe-auth.e2e-spec.ts) — joining a session you don't own returns an error.

### Documentation
- [ ] [`backend/src/modules/realtime/README.md`](../backend/src/modules/realtime/README.md) — namespace map, event catalog (event name, direction, payload schema, side-effects), rate-limit table.

## Implementation guidance

- **Why short-lived socket tokens instead of using the access JWT directly**: because browsers can't set headers on the WebSocket upgrade. Sending the long-lived access token over query string risks logging. The 60 s token is single-purpose, single-use-ish (we don't enforce single-use; it's bounded by TTL).
- **Redis adapter setup must happen after `app.listen`**, but before the gateway accepts connections. NestJS handles this if you use `IoAdapter` correctly; do not roll your own.
- **Room naming**: stick to the catalog. `user:<userId>`, `scribe:session:<sessionId>`. Adding new rooms requires a doc update + a code-review checkbox.
- **Don't broadcast to namespaces**; always target rooms. `io.emit` to a namespace is a footgun under multi-tenant load.
- **Adopt the BullMQ flow producer for child jobs** so the `/jobs` namespace can emit composite progress.
- **Test runner caveat**: Socket.io tests need fake timers off (`vi.useRealTimers()`); the handshake is real-time.

## Success criteria (verification commands)

```bash
# Backend up
pnpm --filter backend dev &
sleep 3

# Get a socket token
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -d '{"email":"t@example.com","password":"GoodPass!2345"}' -H 'content-type: application/json' | jq -r .accessToken)
TOKEN=$(curl -s -X POST http://localhost:3001/api/v1/auth/socket-token -H "Authorization: Bearer $ACCESS" | jq -r .token)

# Connect (use a small Node script)
cat > /tmp/ws.mjs <<EOF
import { io } from 'socket.io-client';
const s = io('http://localhost:3001', { auth: { token: process.argv[2] } });
s.on('welcome', (m) => { console.log('welcome', m); process.exit(0); });
s.on('connect_error', (e) => { console.error('err', e.message); process.exit(1); });
setTimeout(() => { console.error('timeout'); process.exit(2); }, 5000);
EOF
node /tmp/ws.mjs $TOKEN

# Multi-node smoke
BACKEND_PORT=3001 pnpm --filter backend dev &
BACKEND_PORT=3002 pnpm --filter backend dev &
# Use the test in backend/test/realtime/multi-node.e2e-spec.ts; manually:
# Connect a client to :3001, another to :3002, both join scribe:session:test, emit from one, observe on the other.

# Tests
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not implement audio handling. Phase 10.
- Do not write the FE Socket.io client. Phase 17.
- Do not implement co-edit / OT / CRDT. Out of scope.
- Do not enable Socket.io's admin UI in production. Dev-only behind env flag.

## Trade-offs

- **Socket.io adds ~30 KB gz to the frontend bundle.** Acceptable; alternative is native WS + a custom adapter, more work.
- **Redis adapter is a SPOF**: if Redis goes down, multi-node fan-out stops. Single-region single-Redis is the architecture's accepted cost; managed Redis with replicas is the Phase 22 deployment story.

## Handoff to next phase

After this phase:
- A frontend can connect, authenticate, and join rooms.
- Job progress events reach the right user.
- Multi-node delivery via Redis is verified.

Phase 10 picks up here and uses `/scribe` namespace to actually stream audio chunks from the browser to the AI service, with consent capture and session lifecycle persisted.
