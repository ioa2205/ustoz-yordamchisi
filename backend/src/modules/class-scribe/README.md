# Class Scribe

Server-side Class Scribe owns session lifecycle, consent records, audio chunk intake, transcript persistence, and summary job creation. The frontend integration arrives in Phase 17; this module exposes HTTP endpoints under `/api/v1/scribe` and realtime events on the existing `/scribe` namespace.

## Start

```mermaid
sequenceDiagram
  participant FE
  participant API
  participant AI
  participant DB
  FE->>API: POST /scribe/sessions { consentVersion }
  API->>API: check active consent version and AI budget
  API->>DB: create ClassSession
  API->>AI: POST /v1/transcription/start
  AI-->>API: { sessionToken }
  API->>DB: store token and private/scribe/{sessionId}/ prefix
  API-->>FE: { sessionId, uploadAudioR2Prefix }
  FE->>API: POST /scribe/sessions/{id}/consents
  API->>DB: append immutable ClassSessionConsent rows
```

## Chunk

```mermaid
sequenceDiagram
  participant FE
  participant WS
  participant R2
  participant AI
  participant DB
  FE->>WS: joinSession({ sessionId })
  WS->>DB: verify teacher owns session and consent exists
  FE->>WS: audioChunk({ sequence, mimeType, base64 })
  WS->>R2: put private/scribe/{sessionId}/{sequence}.webm
  WS->>AI: POST /v1/transcription/chunk
  AI-->>WS: { text, isFinal, startMs, endMs, speakerLabel }
  WS->>DB: upsert TranscriptChunk by sessionId + sequence
  WS-->>FE: transcriptDelta({ sessionId, sequence, text })
```

## End And Summarize

```mermaid
sequenceDiagram
  participant FE
  participant API
  participant R2
  participant Q as ai-generation queue
  participant AI
  participant DB
  FE->>API: POST /scribe/sessions/{id}/end
  API->>DB: require teacher consent
  API->>R2: assemble full.webm from stored chunks
  API->>DB: mark ClassSession COMPLETED
  API->>Q: enqueue summary:teacher and summary:student
  Q->>DB: read TranscriptChunk excluding revoked/redaction-marked text
  Q->>AI: POST /v1/summary/{teacher|student}
  Q->>DB: upsert SessionSummary
  Q-->>FE: summaryReady({ sessionId, audience })
```

## Consent And Legal Notes

Consent is stored as an append-only legal artifact in `ClassSessionConsent` with `ipAddress`, `userAgent`, `consentVersion`, and `acceptedAt`; records are revoked by setting `revokedAt`, never edited in place. Revocation marks transcript chunks as excluded from summaries for v1, with deeper text scrubbing deferred to the security hardening/redaction phase. Schools remain responsible for configuring retention, jurisdiction-specific notice language, and linking the final privacy policy text from the Phase 17 frontend.
