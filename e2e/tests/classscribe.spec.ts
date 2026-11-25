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
  await freshLogin(page, request, '/app', 'Scribe Teacher')
  await page.goto('/app')
  if (page.url().includes('/onboarding')) {
    await page.getByRole('button', { name: /skip/i }).click()
    await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000, waitUntil: 'commit' })
  }

  await page.goto('/app/live')

  // --- Pick lesson or record without a plan ---
  const noPlanBtn = page.getByRole('button', { name: /record without a plan/i })
  await expect(noPlanBtn).toBeVisible({ timeout: 15_000 })
  await noPlanBtn.click()

  // --- Ready state: Start recording CTA opens the consent dialog ---
  const startCta = page.getByRole('button', { name: /start recording/i })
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

  // --- Recording state: the live notes + night panel controls render ---
  // (the fake mic satisfies getUserMedia so capture.start() succeeds).
  await expect(page.getByRole('button', { name: /end lesson/i })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: /mark moment/i })).toBeVisible()

  // --- End the session ---
  const endReq = page.waitForResponse(
    (r) => /\/scribe\/sessions\/.+\/end$/.test(r.url()) && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /end lesson/i }).click()
  expect((await endReq).status()).toBeLessThan(500)

  // --- Finalisation: opens /app/live/<id> recap in pending or summary state ---
  await page.waitForURL(/\/app\/live\/[^/]+$/, { timeout: 30_000 })
  await expect(
    page
      .getByText(/preparing the summaries|still being prepared|for you|lesson finished/i)
      .first(),
  ).toBeVisible({ timeout: 30_000 })
})
