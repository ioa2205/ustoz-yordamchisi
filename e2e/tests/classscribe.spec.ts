import { expect, test } from '@playwright/test'
import { freshLogin } from '../fixtures/auth'

/**
 * Golden path 7: ClassScribe — start a session, drive it, end it, see summaries.
 *
 * Real audio can't be captured in headless Chromium, so we launch Chromium with
 * a FAKE media device + auto-granted mic permission (test.use below). That makes
 * the real recording pipeline run: Start session → consent modal → agree →
 * getUserMedia(fake) succeeds → phase "recording" (transcript view + recording
 * controls) → End → "processing".
 *
 * DEVIATION NOTE: the fake mic emits a synthetic tone, not speech, so the
 * transcription/summary pipeline (ai-service, also stubbed in this stack)
 * produces no teacher/student summary — the session can't reach the "complete"
 * recap with real summaries. We therefore drive the genuine session lifecycle
 * through the shipped controls and assert it reaches the processing/finalisation
 * stage; we do not fabricate summary content the stack never generates.
 */
test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

test('start a ClassScribe session, record, and end it', async ({ page, request }) => {
  test.setTimeout(120_000)
  await freshLogin(page, request, '/dashboard', 'Scribe Teacher')

  // The dashboard links ClassScribe to /class-scribe but the real route is
  // /live-class (no redirect ships), so navigate there directly.
  await page.goto('/live-class')

  // --- Idle state: the inline Start CTA on /live-class is "Start ClassScribe" ---
  const startCta = page.getByRole('button', { name: /start classscribe/i })
  await expect(startCta).toBeVisible({ timeout: 15_000 })
  await startCta.click()

  // --- Consent modal → agree → start recording ---
  const consent = page.getByRole('dialog')
  await expect(consent.getByText(/recording notice/i)).toBeVisible()
  await consent.getByRole('checkbox').check()
  const createReq = page.waitForResponse(
    (r) => /\/scribe\/sessions$/.test(r.url()) && r.request().method() === 'POST',
  )
  await consent.getByRole('button', { name: /i agree/i }).click()
  // The session is created on the backend.
  expect((await createReq).status()).toBe(201)

  // --- Recording state: the live transcript + recording controls render ---
  // (the fake mic satisfies getUserMedia so capture.start() succeeds).
  await expect(page.getByRole('button', { name: /end/i })).toBeVisible({ timeout: 20_000 })

  // --- End the session ---
  const endReq = page.waitForResponse(
    (r) => /\/scribe\/sessions\/.+\/end$/.test(r.url()) && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /^end$/i }).click()
  expect((await endReq).status()).toBeLessThan(500)

  // --- Finalisation: the UI moves to processing (or, if the stub ever returns
  //     summaries, complete). Either way it leaves the recording state. ---
  await expect(
    page
      .getByText(/processing|wrapping up|summary|summaries|complete/i)
      .first()
      .or(page.getByRole('heading', { name: /summary|complete/i }).first()),
  ).toBeVisible({ timeout: 30_000 })
})
