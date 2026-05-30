# Realtime Module

Socket.IO runs on the API server and uses the Redis adapter for multi-node room
fan-out. Browser clients first exchange their bearer access token for a
60-second socket token:

`POST /api/v1/auth/socket-token -> { token, expiresAt }`

Clients pass that token in `handshake.auth.token`. The gateway verifies it with
`WS_TOKEN_SECRET`, checks the backing auth session, and attaches
`socket.data.user`.

## Namespaces and Rooms

| Namespace | Purpose | Rooms |
| --- | --- | --- |
| `/` | default app socket, welcome event, user room join | `user:<userId>` |
| `/scribe` | ClassScribe room skeleton; audio is Phase 10 | `scribe:session:<sessionId>` |
| `/jobs` | BullMQ progress fan-out | `user:<userId>` |

Room names are part of the contract. New room families need a docs update and
code-review sign-off.

## Event Catalog

| Event | Direction | Payload | Side effects |
| --- | --- | --- | --- |
| `welcome` | server -> client (`/`) | `{ userId, socketId, namespace }` | Confirms auth and `user:<userId>` join. |
| `joinSession` | client -> server (`/scribe`) | `{ sessionId: string }` | Verifies session ownership, joins `scribe:session:<sessionId>`, emits `presence` and `participantJoined` to that room. Ack: `{ ok: true, room }` or `{ ok: false, error }`. |
| `leaveSession` | client -> server (`/scribe`) | `{ sessionId: string }` | Leaves `scribe:session:<sessionId>`. Ack: `{ ok: true }`. |
| `presence` | server -> client (`/scribe`) | `{ sessionId, userId, presence }` | Snapshot of Redis-backed user presence. |
| `participantJoined` | server -> client (`/scribe`) | `{ sessionId, userId, socketId, joinedAt }` | Room-scoped notification only. |
| `audioChunk` | client -> server (`/scribe`) | Phase 10 payload | Returns `{ ok: false, error: "not-implemented" }` in this phase. |
| `bookmark` | client -> server (`/scribe`) | Phase 10 payload | Returns `{ ok: false, error: "not-implemented" }` in this phase. |
| `endSession` | client -> server (`/scribe`) | Phase 10 payload | Returns `{ ok: false, error: "not-implemented" }` in this phase. |
| `progress` | server -> client (`/jobs`) | `{ queue, jobId, name, progress }` | Emitted to the job owner's `user:<userId>` room. |
| `completed` | server -> client (`/jobs`) | `{ queue, jobId, name, result }` | Emitted to the job owner's `user:<userId>` room. |
| `failed` | server -> client (`/jobs`) | `{ queue, jobId, name, error }` | Emitted to the job owner's `user:<userId>` room. |
| `error` | server -> client | `"RATE_LIMITED"` | Emitted when the Redis sliding-window limiter rejects an event. |

## Presence

Presence is stored in Redis under `user:<userId>:devices` as a TTL-bounded
sorted set where members are socket IDs and scores are expiry timestamps.
`GET /api/v1/users/:id/presence` returns:

```json
{
  "online": true,
  "lastSeen": "2026-05-21T00:00:00.000Z",
  "devices": [{ "socketId": "...", "expiresAt": "..." }]
}
```

The route is restricted to `TEACHER`.

## Rate Limits

| Event | Limit |
| --- | --- |
| `joinSession` | 10/minute per user |
| `audioChunk` | 50/second per user (placeholder until Phase 10) |
| default socket events | 120/minute per user |

## Shutdown

On `SIGTERM`, the Redis adapter service waits 10 seconds for in-flight work to
drain, then calls `io.disconnectSockets(true)` and closes its Redis pub/sub
clients.
