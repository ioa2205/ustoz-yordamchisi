import { expect, test } from '@playwright/test'
import { freshLogin } from '../fixtures/auth'

test('google calendar settings show the connection state and OAuth results', async ({ page, request }) => {
  await freshLogin(page, request, '/app', 'Calendar Teacher')
  await page.goto('/app')
  if (page.url().includes('/onboarding')) {
    await page.getByRole('button', { name: /skip/i }).click()
    await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
  }

  const calendarUrl = '/app/settings/integrations/google-calendar'
  const statusResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/integrations/google-calendar/status') &&
      response.request().method() === 'GET',
  )
  await page.goto('/app/settings/integrations')
  await page.getByRole('link', { name: 'Manage Google Calendar' }).click()
  await expect(page).toHaveURL(calendarUrl)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Google Calendar', exact: true })).toBeVisible()
  await expect(main.getByText('Not connected', { exact: true })).toBeVisible()

  const status = (await (await statusResponse).json()) as { configured?: boolean }
  const connect = main.getByRole('button', { name: 'Connect Google Calendar', exact: true })
  if (status.configured) {
    await expect(connect).toBeEnabled()
  } else {
    await expect(main.getByText(/google calendar isn.t set up/i)).toBeVisible()
    await expect(connect).toBeDisabled()
  }

  await page.goto(calendarUrl + '?status=error&code=access_denied')
  const alert = main.getByRole('alert').filter({ hasText: /couldn.t connect google calendar/i })
  await expect(alert).toContainText('access_denied')
  await expect(page).toHaveURL(calendarUrl)

  // Simulate the connection Google writes after a successful OAuth return.
  await page.route('**/integrations/google-calendar/status', (route) =>
    route.fulfill({
      json: {
        configured: true,
        connected: true,
        integration: {
          externalId: 'teacher@gmail.com',
          lastSyncAt: new Date().toISOString(),
        },
      },
    }),
  )
  await page.goto(calendarUrl + '?status=connected')
  await expect(main.getByRole('status').filter({ hasText: 'Google Calendar connected.' })).toBeVisible()
  await expect(main.getByText('Connected', { exact: true })).toBeVisible()
  await expect(main.getByText('teacher@gmail.com', { exact: true })).toBeVisible()
  await expect(main.getByRole('button', { name: 'Sync now' })).toBeVisible()
  await expect(main.getByRole('button', { name: 'Disconnect' })).toBeVisible()
  await expect(page).toHaveURL(calendarUrl)

  await page.unroute('**/integrations/google-calendar/status')
  await page.goto('/app/week')
  await expect(main.getByRole('heading', { level: 1, name: /^week/i })).toBeVisible()
  await expect(main.getByRole('button', { name: 'Today', exact: true })).toBeVisible()
  await expect(main.getByRole('radiogroup', { name: 'Calendar view' })).toBeVisible()
})
