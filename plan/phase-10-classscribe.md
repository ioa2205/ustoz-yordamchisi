# Phase 10 — ClassScribe & LiveClassMode (Backend)

> Token cost: **large** (~70–100k). The single trickiest feature in the rebuild.

## Prerequisites
- Phases completed: 0–9.
- Required env vars: `R2_*` (storage), AI keys from Phase 5. Plus `CLASS_SCRIBE_CONSENT_VERSION` (string, e.g., `2026-01-15`).
- Required services: full stack.

## Context for fresh session

Architecture reference: §7 (realtime), §6 (AI service contract — transcription endpoints). Legacy reference: [`src/services/ClassScribeService.ts`](../src/services/ClassScribeService.ts), [`src/services/AudioService.ts`](../src/services/AudioService.ts), [`src/components/ClassScribeWidget.tsx`](../src/components/ClassScribeWidget.tsx). Note: legacy transcription happens *in the browser* via Web Speech API; the new design moves it server-side for quality, durability, and cost predictability.

This phase ships the server-side half: session lifecycle endpoints, consent capture with durable records, audio chunk streaming over Socket.io to the AI service, transcript persistence, end-of-session summarization. Frontend integration is Phase 17.

## Goal
A teacher with a verified consent record can start a class session via `POST /api/v1/scribe/sessions`, stream audio chunks over Socket.io, receive interim transcripts, end the session, and have teacher + student summaries generated as queued jobs. All transcripts persist to `TranscriptChunk`; summaries to `SessionSummary`; consents to `ClassSessionConsent`.

## Deliverables (checklist)

### Class Scribe module
- [ ] [`backend/src/modules/class-scribe/`](../backend/src/modules/class-scribe/) — module, controller, service, repositories.
- [ ] Endpoints (HTTP):
  - `GET /api/v1/scribe/sessions?cursor=&limit=&classroomId=` — list for the current teacher.
  - `POST /api/v1/scribe/sessions` — body `{ classroomId?, linkedLessonPlanId?, consentVersion }`. Verifies `consentVersion === CLASS_SCRIBE_CONSENT_VERSION` (refuses stale consents). Returns `{ sessionId, uploadAudioR2Prefix }`.
  - `GET /api/v1/scribe/sessions/:id` — full session object.
  - `PATCH /api/v1/scribe/sessions/:id` — limited fields (linkedLessonPlanId, title).
  - `DELETE /api/v1/scribe/sessions/:id` — soft-cancel an active session; hard-delete a draft (no transcript yet).
  - `POST /api/v1/scribe/sessions/:id/consents` — body `{ studentIds?: string[], teacherConsent: boolean, ipAddress, userAgent }`. Creates `ClassSessionConsent` rows. The teacher's own consent is mandatory; per-student consents may be added incrementally as students physically opt-in.
  - `DELETE /api/v1/scribe/sessions/:id/consents/:consentId` — revoke; this also flags affected transcript chunks for redaction (Phase 23-ish ops review).
  - `POST /api/v1/scribe/sessions/:id/bookmarks` — body `{ atSeconds, note }`.
  - `POST /api/v1/scribe/sessions/:id/end` — mutates `endedAt`; enqueues two summarization jobs (`summary:teacher` and `summary:student`).
  - `GET /api/v1/scribe/sessions/:id/transcript?since=` — paginated transcript chunks.
  - `GET /api/v1/scribe/sessions/:id/summaries` — returns teacher + student summaries (404 if not yet generated).
  - `GET /api/v1/scribe/sessions/:id/audio-url` — returns signed R2 URL for the recorded audio (after session ends).

### Socket.io events (extends `/scribe` namespace from Phase 9)
- [ ] `joinSession({ sessionId })` — already in Phase 9; now verifies consent presence.
- [ ] `audioChunk({ sessionId, sequence, mimeType, base64 })` — binary audio chunk; max 64 KB per chunk; rate-limited 50/sec/user. Server:
  1. Validates session is in `IN_PROGRESS`.
  2. Stores chunk in R2 under `scribe/<sessionId>/<sequence>.webm`. The full session audio is reassembled on `endSession`.
  3. Forwards a server-to-server call to AI service `POST /v1/transcription/chunk`.
  4. AI service returns partial transcript; gateway emits `transcriptDelta({sessionId, sequence, text})` to the session room.
- [ ] `bookmark({ sessionId, atSeconds, note })` — convenience socket version of the HTTP endpoint; useful in low-latency UI.
- [ ] `endSession({ sessionId })` — convenience socket version of `/end`.

### AI service transcription endpoints
- [ ] [`ai-service/app/routers/transcription.py`](../ai-service/app/routers/transcription.py):
  - `POST /v1/transcription/start` — initializes a session-scoped Gemini transcription session (uses Gemini Live API or equivalent). Returns `{ sessionToken }`.
  - `POST /v1/transcription/chunk` — accepts base64 audio chunk + session token; returns `{ text, isFinal, startMs, endMs, speakerLabel? }`.
  - `POST /v1/transcription/end` — closes the session.
- [ ] On the AI side, use Gemini's audio model; if unavailable, fall back to `whisper-large-v3` via an external provider (left as an env-driven adapter, default off).

### Persistence
- [ ] `TranscriptChunk` rows are written by the backend after each AI response. Order by `sequence`. The `isFinal` flag determines whether to overwrite or insert.
- [ ] Audio is stored in R2 under `private/scribe/<sessionId>/`. The R2 bucket policy denies public access; signed URLs only.
- [ ] `ClassSessionConsent` is immutable once written (we can revoke but cannot edit a record after the fact).

### Background jobs for summarization
- [ ] `ai-generation` queue gains two job types: `summary:teacher` and `summary:student`. Each:
  1. Reads the session's transcript (concatenated).
  2. Calls AI service `POST /v1/summary/{teacher|student}`.
  3. Persists `SessionSummary` row with `audience`, `content`, `modelUsed`, `promptVersion`.
  4. Emits `summaryReady({sessionId, audience})` to the teacher's `user:<userId>` room.

### Consent policy
- [ ] [`backend/src/modules/class-scribe/consent.service.ts`](../backend/src/modules/class-scribe/consent.service.ts):
  - `getActiveConsentVersion(): string` — reads env.
  - `requireConsent(sessionId): void` — throws if teacher consent missing.
  - `redactChunks(sessionId, studentId)` — on revocation, marks chunks for redaction (a worker pass scrubs the text of identifying phrases; for v1 simply mark and exclude from summaries).

### Tests
- [ ] [`backend/test/scribe/lifecycle.e2e-spec.ts`](../backend/test/scribe/lifecycle.e2e-spec.ts) — create → consent → end (no chunks) succeeds; create → end without consent fails.
- [ ] [`backend/test/scribe/chunk-streaming.e2e-spec.ts`](../backend/test/scribe/chunk-streaming.e2e-spec.ts) — Socket.io client emits 10 audio chunks with mocked AI service; assert `TranscriptChunk` rows match.
- [ ] [`backend/test/scribe/summary-generation.e2e-spec.ts`](../backend/test/scribe/summary-generation.e2e-spec.ts) — end session → wait for jobs → assert `SessionSummary` rows + `summaryReady` event.
- [ ] [`ai-service/tests/test_transcription.py`](../ai-service/tests/test_transcription.py) — Gemini SDK mocked; chunk → text round-trip; closed session rejects further chunks.

### Documentation
- [ ] [`backend/src/modules/class-scribe/README.md`](../backend/src/modules/class-scribe/README.md) — sequence diagrams (start, chunk, end, summarize). Legal section (one paragraph): consent regime, retention, revocation, jurisdictional caveats. Link to the company's privacy policy from the FE (real text in Phase 17).

## Implementation guidance

- **Consent is a legal artefact**: durable, with `ipAddress`, `userAgent`, `consentVersion`, `acceptedAt`. The version string changes whenever the consent text changes. Revocation is by timestamp, not by deletion of the row.
- **Audio storage**: chunks go to R2 individually for resilience (a crashed session is still recoverable). The full file is assembled by the worker on `endSession` and stored at `private/scribe/<sessionId>/full.webm`.
- **Backpressure**: the gateway rate-limits chunks to 50/sec/user. The AI side has its own rate limits; if the AI service returns 429, the gateway drops the chunk and emits `transcriptDeltaDropped` so the FE can show a quality indicator.
- **Speaker labels** (teacher vs. student): Gemini's audio output may include them. If not, we tag everything as `unknown` for v1 and add diarization in v1.1.
- **Latency target**: chunk → transcriptDelta in ≤ 1.5 s p95. Test with a 30-min sample audio file; if we miss the target, tune chunk size or model.
- **Encryption at rest**: R2 supports SSE-C; the bucket policy enforces it. Audio file keys reference the customer-managed key.
- **PII redaction**: post-MVP. Phase 21 (security hardening) revisits.
- **Cost ceiling**: a long session can rack up cost. The session-start endpoint checks the user's daily AI budget; the chunk handler re-checks every 60 chunks; if the budget would be exceeded, end the session gracefully with a notification.

## Success criteria (verification commands)

```bash
# Backend up
WORKER_MODE=both pnpm --filter backend dev &
sleep 3

ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -d '{"email":"t@example.com","password":"GoodPass!2345"}' -H 'content-type: application/json' | jq -r .accessToken)

# Start session
SESSION=$(curl -s -X POST http://localhost:3001/api/v1/scribe/sessions -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' -d '{"consentVersion":"2026-01-15"}' | jq -r .sessionId)

# Add teacher consent
curl -s -X POST http://localhost:3001/api/v1/scribe/sessions/$SESSION/consents -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"teacherConsent":true,"ipAddress":"127.0.0.1","userAgent":"curl/8"}' | jq

# Stream audio via the test helper
node backend/test/scribe/stream-sample.mjs $SESSION $ACCESS sample.webm

# End session
curl -s -X POST http://localhost:3001/api/v1/scribe/sessions/$SESSION/end -H "Authorization: Bearer $ACCESS"

# Poll summaries
for i in {1..60}; do
  R=$(curl -s -H "Authorization: Bearer $ACCESS" http://localhost:3001/api/v1/scribe/sessions/$SESSION/summaries)
  echo "$R"; echo "$R" | jq -e '.teacher and .student' && break; sleep 1
done

# Tests
pnpm --filter backend test
cd ai-service && pytest && cd ..
```

## Anti-goals (do NOT do in this phase)

- Do not build the ClassScribe widget UI. Phase 17.
- Do not build speaker diarization. Roadmap.
- Do not build PII redaction on stored transcripts. Roadmap (Phase 21 sketches).
- Do not enable open-internet WebRTC. We use Socket.io only.

## Trade-offs

- **R2 chunk storage** is O(n) writes per session, but each is small and resilient. Alternative: in-memory buffer that flushes once at end-of-session — faster but loses everything on crash.
- **Server-side transcription** is more expensive than browser STT. Required for accuracy, durability, and (importantly) auditability — the school can prove what was said.

## Handoff to next phase

After this phase:
- ClassScribe end-to-end on the backend works.
- Summarization runs as jobs; events stream to the FE.
- All transcripts persist; consents persist; revocation works.

Phase 11 picks up here and finishes file storage (Cloudflare R2 signed uploads, virus scanning hook, lifecycle policies) so resources, slide images, and ClassScribe audio have a unified file-handling story.
