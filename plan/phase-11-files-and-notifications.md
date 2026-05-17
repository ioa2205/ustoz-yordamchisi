# Phase 11 — File Storage (R2) + Notifications (Email/SMS)

> Token cost: **medium** (~40–60k). Two thin modules that several earlier phases stubbed.

## Prerequisites
- Phases completed: 0–10.
- Required env vars: `R2_*` (account, keys, bucket names, public base URL), `RESEND_API_KEY`, `EMAIL_FROM`, `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`.
- Required services: Cloudflare R2 (live) + Resend account + Eskiz account. For local dev, R2 can be replaced by MinIO; Resend by Mailcatcher (Phase 0).

## Context for fresh session

Architecture reference: §6 (AI service — image URLs land in R2 in this phase), §11 (notifications belong to the `email` BullMQ queue from Phase 6). Several earlier phases ship with `r2Key` placeholders (Phase 7 presentation images, Phase 10 ClassScribe audio chunks) — this phase implements the upload/download/lifecycle plumbing.

## Goal
- `files` module exposes signed upload URLs (`POST /files/upload-url`), signed download URLs (`GET /files/:key/url`), and a virus-scan hook (`POST /files/:key/scanned`).
- All buckets are private; public reads go via short-lived signed URLs only.
- `notifications` module ships email (Resend) and SMS (Eskiz) adapters. Producers in other modules now actually deliver instead of stubbing logs.
- Email templates are React Email components; SMS templates are plain-text Handlebars.

## Deliverables (checklist)

### Files module
- [ ] [`backend/src/modules/files/files.module.ts`](../backend/src/modules/files/files.module.ts) + controller + service + provider.
- [ ] [`backend/src/modules/files/r2.client.ts`](../backend/src/modules/files/r2.client.ts) — `@aws-sdk/client-s3` configured for R2 (endpoint, region `auto`). Methods: `getSignedUploadUrl({key, contentType, contentLengthLimit, expiresIn})`, `getSignedDownloadUrl({key, expiresIn, asAttachment?, filename?})`, `deleteObject(key)`, `headObject(key)`.
- [ ] Endpoints:
  - `POST /api/v1/files/upload-url` — body `{ kind: 'lesson-image' | 'resource' | 'avatar' | 'scribe-chunk' | 'presentation-image' | 'quiz-scan', contentType, sizeBytes }`. Validates content type against an allowlist, size against per-kind cap. Returns:
    ```json
    {
      "key": "private/uploads/2026/05/<userId>/<uuid>",
      "uploadUrl": "https://<account>.r2.cloudflarestorage.com/...?...",
      "method": "PUT",
      "headers": {"x-amz-...": "..."},
      "expiresAt": "..."
    }
    ```
  - `POST /api/v1/files/uploaded` — body `{ key, sha256? }`. Backend `headObject` confirms file exists and matches the expected size/contentType. Returns `{ ok: true, scanQueued: true }` and enqueues a virus-scan job.
  - `GET /api/v1/files/:key/url` — returns a 5-min signed download URL. Ownership check by prefix.
  - `DELETE /api/v1/files/:key` — soft-delete (move to `_trash/` prefix); a daily lifecycle policy purges trash older than 30 days.
- [ ] [`backend/src/modules/files/virus-scan.processor.ts`](../backend/src/modules/files/virus-scan.processor.ts) — placeholder. v1 has no real AV; the processor logs and marks scan as `OK`. The hook exists so we can drop in ClamAV/Cloudflare R2 Vector AV later without API changes.
- [ ] [`backend/src/modules/files/files.service.ts`](../backend/src/modules/files/files.service.ts) — key naming policy:
  - `private/uploads/YYYY/MM/<userId>/<uuid>` — user-uploaded.
  - `private/ai/lessons/<lessonId>/...` — AI-generated images.
  - `private/scribe/<sessionId>/<sequence>.webm` — ClassScribe chunks.
  - `private/exports/<userId>/<jobId>/...` — export outputs.
- [ ] Hooking into Phase 7: presentation image worker now uploads to R2 and stores the `r2Key` instead of inline data URLs. Phase 10 chunk handler already writes to R2.

### Bucket setup (one-time)
- [ ] Two buckets: `<env>-public` (rare; for marketing assets only) and `<env>-private` (everything else).
- [ ] Lifecycle policy on `<env>-private`: delete `_trash/*` after 30 days, abort multipart uploads after 7 days.
- [ ] Bucket CORS: `*` origins for `PUT` and `GET` with `*` headers (R2 ignores most CORS; this is to satisfy XHR).
- [ ] Documented in [`infrastructure/r2/README.md`](../infrastructure/r2/README.md) including the exact CLI commands using `wrangler r2 bucket ...`.

### Notifications module
- [ ] [`backend/src/modules/notifications/notifications.module.ts`](../backend/src/modules/notifications/notifications.module.ts).
- [ ] [`backend/src/modules/notifications/email/`](../backend/src/modules/notifications/email/):
  - `email.service.ts` — `send(template, { to, subject, props })`. Uses Resend SDK; in dev, redirects to Mailcatcher SMTP (`smtp://localhost:1025`).
  - `templates/` — React Email components. Initial set: `welcome.tsx`, `password-reset.tsx`, `verify-email.tsx`, `weekly-digest.tsx`, `intervention-suggested.tsx`, `summary-ready.tsx`.
  - `email.processor.ts` — BullMQ processor consuming `EmailJob`. Picks template by name; renders; sends.
- [ ] [`backend/src/modules/notifications/sms/`](../backend/src/modules/notifications/sms/):
  - `eskiz.client.ts` — auth (cache 25-day token in Redis), `sendSms({to, body})`.
  - `sms.service.ts` — `send(template, { to, props })`. Templates are plain-text Handlebars; localization handled by `@app/i18n` (see below).
- [ ] [`backend/src/modules/notifications/preferences.service.ts`](../backend/src/modules/notifications/preferences.service.ts) — reads `UserPreferences.emailNotifications` and `pushNotifications` shape; respects unsubscribe state per channel/topic.
- [ ] Producer integration: every prior module that wants to notify (auth password reset, scribe summary ready, intervention suggested) calls `notifications.email.send(...)` / `notifications.sms.send(...)` — these enqueue an `EmailJob`/`SmsJob` (yes, add `SmsJob` to Phase 6's queue list).

### Internal i18n for emails / SMS
- [ ] [`packages/i18n/`](../packages/i18n/) — new shared package `@app/i18n`. Two reasons we need it on the backend, not just on the frontend's next-intl:
  - Email and SMS text need to be in the user's `uiLocale`.
  - Backend-side rendering of templates wants the same dictionaries.
- [ ] JSON dictionaries per locale: `en.json`, `ru.json`, `uz.json`. Same key structure as the frontend's messages (kept in sync via a CI lint).
- [ ] `getDict(locale)` returns the dictionary; `t(locale, key, vars)` formats with ICU MessageFormat.

### Lifecycle policies
- [ ] Document retention: ClassScribe audio kept 90 days, exports 30 days, AI images indefinitely, user uploads indefinitely until user deletes.
- [ ] A scheduled BullMQ `cleanup` queue runs daily (cron via BullMQ's repeatable jobs). For v1, the only entry is "delete `_trash/` older than 30 days" (R2 lifecycle policy does this already; the job is a belt-and-braces audit + logger).

### Tests
- [ ] [`backend/test/files/signed-url.e2e-spec.ts`](../backend/test/files/signed-url.e2e-spec.ts) — request upload URL, PUT a small file via the URL (using a local MinIO stand-in or live R2 in CI), then `POST /files/uploaded` succeeds.
- [ ] [`backend/test/files/ownership.e2e-spec.ts`](../backend/test/files/ownership.e2e-spec.ts) — user A cannot fetch user B's key.
- [ ] [`backend/test/files/size-limit.e2e-spec.ts`](../backend/test/files/size-limit.e2e-spec.ts) — exceeding the per-kind cap is rejected at request time.
- [ ] [`backend/test/notifications/email.e2e-spec.ts`](../backend/test/notifications/email.e2e-spec.ts) — enqueue welcome email; assert Mailcatcher receives it; assert template renders.
- [ ] [`backend/test/notifications/sms.e2e-spec.ts`](../backend/test/notifications/sms.e2e-spec.ts) — mock Eskiz client; assert correct payload, correct locale.

## Implementation guidance

- **R2 + SDK quirks**: use `signatureVersion: 'v4'`, force `signatureCacheSize: 0` to avoid bad caches. Set `requestChecksumCalculation: 'WHEN_REQUIRED'` if AWS SDK warns about CRC mismatch.
- **Don't trust the client's `Content-Length`** — verify via `headObject` after upload. The size limit is enforced both at signed-URL generation (via `Content-Length` condition) and post-upload (via headObject sanity).
- **Avatar uploads** are an exception: keep the most recent in a stable key `private/avatars/<userId>` (overwrite-on-upload) so the URL doesn't change on every update.
- **Resend rate limits**: default 10/sec. Wrap in BullMQ concurrency 5 to stay under.
- **Eskiz quirks**: phone format `998XXXXXXXXX` (no `+`); the API rejects malformed numbers silently. Validate before sending.
- **Email tracking**: turn off click + open tracking in the Resend dashboard. Privacy; pixel images annoy users.
- **Bounce / complaint handling**: Resend webhook → `POST /api/v1/webhooks/resend` → mark email as bounced on `UserPreferences`. Stub the webhook in this phase; the security review in Phase 21 adds signature verification.

## Success criteria (verification commands)

```bash
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -d '{"email":"t@example.com","password":"GoodPass!2345"}' -H 'content-type: application/json' | jq -r .accessToken)

# Upload URL
RES=$(curl -s -X POST http://localhost:3001/api/v1/files/upload-url -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"kind":"avatar","contentType":"image/png","sizeBytes":12345}')
KEY=$(echo $RES | jq -r .key); URL=$(echo $RES | jq -r .uploadUrl)

# PUT a real file
echo "test content" > /tmp/avatar.png
curl -s -X PUT --upload-file /tmp/avatar.png -H 'content-type: image/png' "$URL"

# Confirm
curl -s -X POST http://localhost:3001/api/v1/files/uploaded -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' -d "{\"key\":\"$KEY\"}"

# Download
curl -s -H "Authorization: Bearer $ACCESS" "http://localhost:3001/api/v1/files/$KEY/url" | jq

# Email: trigger password reset
curl -s -X POST http://localhost:3001/api/v1/auth/password/forgot -H 'content-type: application/json' -d '{"email":"t@example.com"}'
# Open Mailcatcher http://localhost:8025

# Tests
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not implement push notifications. Roadmap.
- Do not implement direct user-to-user messaging. Out of scope.
- Do not implement webhooks for Stripe/Click/Payme. No payments in v1.
- Do not implement a real virus scanner. The hook exists; a stub passes everything as clean.

## Trade-offs

- **R2 over S3**: no egress fees, Cloudflare's network. Trade: fewer SDK extras; some AWS docs don't apply 1:1. Acceptable.
- **Resend over SES**: better DX, faster setup. Trade: more expensive at scale; we can migrate later if needed.
- **No client-direct R2 upload (using signed URLs)** vs. through-backend upload: signed URLs win for cost and throughput. Through-backend is simpler but doubles bandwidth bills.

## Handoff to next phase

After this phase:
- The backend is feature-complete (modulo polish from later phases).
- Files have a clean API; ClassScribe audio, slide images, exports all flow through R2.
- Emails and SMS messages send for real.

Phase 12 picks up here and stands up the Next.js frontend in earnest — design system, layouts, navigation, settings, i18n, the auth UI proper, and the shadcn library import.
