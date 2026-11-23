import { expect, test } from '@playwright/test'
import { freshLogin } from '../fixtures/auth'

/**
 * Golden path 8: connect Google Calendar (mocked OAuth) and see events on
 * /app/week.
 *
 * DEVIATION NOTE: this deployment has no Google OAuth credentials
 * (`GET /integrations/google-calendar/status` → {configured:false,
 * connected:false}; `auth-url` → 503 GOOGLE_OAUTH_NOT_CONFIGURED). A real OAuth
 * round-trip therefore cannot happen. Per the brief's fallback, we (1) assert
 * the genuine not-connected / not-configured UI state, (2) mock the integration
 * status at the network boundary to drive the CONNECTED UI state (Connected
 * badge + Sync now + Disconnect), exercising the connect/disconnect surface, and
 * (3) confirm /app/week — the destination where synced events render — loads.
 */
test('google calendar integration: not-connected and (mocked) connected states', async ({
  page,
  request,
}) => {
  await freshLogin(page, request, '/app', 'Calendar Teacher')

  // --- (1) Real state: not connected, not configured on this deployment ---
  await page.goto('/app/settings/integrations/google-calendar')
  await expect(page.getByRole('heading', { name: /google calendar/i }).first()).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByText(/not connected/i)).toBeVisible()
  await expect(page.getByText(/not configured/i)).toBeVisible()
  // Connect CTA is present but disabled when OAuth isn't configured.
  const connectBtn = page.getByRole('button', { name: /connect google calendar/i })
  await expect(connectBtn).toBeVisible()
  await expect(connectBtn).toBeDisabled()

  // --- (2) Mock the OAuth result: stub the status endpoint as connected ---
  await page.route('**/integrations/google-calendar/status', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        configured: true,
        connected: true,
        integration: {
          externalId: 'teacher@gmail.com',
          lastSyncAt: new Date().toISOString(),
        },
      }),
    })
  })
  // Navigate via the callback-success URL the backend redirects to; the page
  // shows a "connected" toast and refetches status (now mocked as connected).
  await page.goto('/app/settings/integrations/google-calendar?status=connected')
  await expect(page.getByText(/^connected$/i)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText(/teacher@gmail\.com/i)).toBeVisible()
  // Connected state exposes Sync now + Disconnect controls.
  await expect(page.getByRole('button', { name: /sync now/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /disconnect/i })).toBeVisible()

  // --- (3) The calendar board (where synced events appear) renders ---
  await page.unroute('**/integrations/google-calendar/status')
  await page.goto('/app/week')
  await expect(page.getByRole('heading', { name: /^calendar$/i }).first()).toBeVisible({
    timeout: 15_000,
  })
  // The board renders its view controls (Today / Month etc.).
  await expect(page.getByRole('button', { name: /today/i }).first()).toBeVisible()
})
