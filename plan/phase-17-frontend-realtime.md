# Phase 17 — Frontend Real-Time (ClassScribe + LiveClassMode + Calendar)

> Token cost: **medium-large** (~50–80k).

## Prerequisites
- Phases completed: 0–16.

## Context for fresh session

Backend ClassScribe (Phase 10) accepts audio chunks over Socket.io and streams transcript deltas back. Backend calendar (built incrementally; finish in this phase if not done) supports CRUD + Google sync. Architecture reference: §7.

## Goal
- A ClassScribe widget that captures audio, streams it, and shows live transcript.
- A LiveClassMode page with consent capture, lesson-plan linking, in-session bookmarks, end-of-session summary.
- A calendar page with month/week/day views and Google Calendar sync.

## Deliverables (checklist)

### ClassScribe widget
- [ ] [`frontend/src/features/scribe/ClassScribeWidget.tsx`](../frontend/src/features/scribe/ClassScribeWidget.tsx) — floating widget mounted globally inside `(app)/layout.tsx`. States:
  - `idle`: shows a microphone button + "Start session" → opens consent modal.
  - `consent-pending`: full-screen modal with the policy text (loaded from `messages/<locale>/scribe-consent.md` rendered with markdown), version visible, teacher checkbox + "I agree" CTA → calls `POST /scribe/sessions` + `POST /sessions/:id/consents`.
  - `recording`: timer, audio-level meter, "End" button, "Add bookmark" button, "Pause" toggle.
  - `processing`: post-end card showing summary generation progress.
  - `complete`: card with teacher summary + student summary, signed audio download link, "Open lesson recap" CTA.
- [ ] [`frontend/src/features/scribe/useAudioCapture.ts`](../frontend/src/features/scribe/useAudioCapture.ts) — wraps `getUserMedia({audio: {echoCancellation, noiseSuppression}})`, `MediaRecorder` with 1-second timeslice, emits `dataavailable` chunks. Pipes through `useScribeSocket`.
- [ ] [`frontend/src/features/scribe/useScribeSocket.ts`](../frontend/src/features/scribe/useScribeSocket.ts) — connects to `/scribe`, joins `scribe:session:<id>`, emits `audioChunk` events (chunks base64-encoded), receives `transcriptDelta` events.
- [ ] [`frontend/src/features/scribe/TranscriptView.tsx`](../frontend/src/features/scribe/TranscriptView.tsx) — appends deltas, auto-scrolls, lets the teacher click a chunk to add a bookmark at that timestamp.
- [ ] **Microphone permissions error handling**: explicit UI when permission denied; link to browser docs.
- [ ] **Reconnection**: if the socket drops mid-session, audio chunks queue locally; on reconnect, re-emit by sequence. After 30 s offline, end the session and show a warning.

### LiveClassMode page
- [ ] [`(app)/live-class/page.tsx`](../frontend/src/app/(app)/live-class/page.tsx) — full-screen mode:
  - Left: lesson-plan-of-record (linked via `linkedLessonPlanId`). Read-only view, scrollable.
  - Center: ClassScribe controls + live transcript.
  - Right: AI side-panel — "Ask about this lesson" (chat with Gemini live, using the lesson plan + transcript as context); "Highlight" recent transcript.
- [ ] Exit confirmation modal if recording is in progress.
- [ ] Mobile: the right panel collapses to a tab.

### Calendar
- [ ] [`(app)/calendar/page.tsx`](../frontend/src/app/(app)/calendar/page.tsx) — uses `react-big-calendar` or build on `date-fns` + custom views. Three view modes (month/week/day), event creation modal, drag-to-resize, drag-to-move.
- [ ] [`(app)/settings/integrations/google-calendar`](../frontend/src/app/(app)/settings/integrations/google-calendar/page.tsx) — connect/disconnect; status, last sync, sync now action.
- [ ] Backend additions if not yet in Phase 8/11:
  - `GET /api/v1/integrations/google-calendar/auth-url` → returns OAuth URL with calendar scope.
  - `GET /api/v1/integrations/google-calendar/callback` → encrypts tokens, stores in `UserIntegration`, redirects.
  - `POST /api/v1/integrations/google-calendar/sync` → enqueues `sync-google-calendar` job; worker fetches events and upserts `CalendarEvent` rows.

### Notifications drawer updates
- [ ] When a `summaryReady` event arrives, the bell badge increments and the user can click through to the session's summaries page.

### Tests
- [ ] [`frontend/test/scribe/widget.e2e.ts`](../frontend/test/scribe/widget.e2e.ts) — happy path with a mocked `MediaRecorder`. Stub the socket to echo transcript deltas; assert UI updates.
- [ ] [`frontend/test/scribe/reconnect.spec.ts`](../frontend/test/scribe/reconnect.spec.ts) — simulate disconnect; assert queueing + replay.
- [ ] [`frontend/test/calendar/dragdrop.spec.ts`](../frontend/test/calendar/dragdrop.spec.ts) — drag event to a new slot; PATCH issued.

## Implementation guidance

- **Audio chunk size**: target 1-second chunks at ~16 kbps Opus. Larger = more latency, smaller = more network overhead. 1 s is a good middle.
- **Base64 vs binary frames**: Socket.io supports both. Binary frames win for size; we use binary unless the server cluster has a known transcoding issue.
- **Permission UX**: explain *why* we need the mic before asking. Don't trigger the prompt on widget mount; wait for the explicit "Start session" click. Browsers remember the decision; a second-time user clicks once.
- **The "Ask about this lesson" panel** uses a Gemini chat session via SSE through the backend AI gateway. Keep the chat history client-side; if you persist it, scope to the session record.
- **Reconnection logic must not duplicate chunks**. The backend tracks `sequence`; the client persists the last-acknowledged sequence in IndexedDB; on reconnect, the client re-emits from that sequence + 1.

## Success criteria (verification commands)

```bash
pnpm dev

# Manual:
# 1. Start a class scribe session; record ~30 seconds; observe transcript deltas.
# 2. Add a bookmark; verify it persists.
# 3. End session; observe processing → complete; review summaries.
# 4. Connect Google Calendar (real account) → events appear in calendar view.

# Tests
pnpm --filter frontend test
```

## Anti-goals (do NOT do in this phase)

- Do not build screen sharing or video. Audio only.
- Do not build multi-teacher co-presence in a session. Roadmap.

## Handoff to next phase
ClassScribe and live class mode work end-to-end; Calendar with Google sync ships. Phase 18 finishes marketing pages with SSG.
