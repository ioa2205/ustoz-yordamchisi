import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

const API_BASE = process.env.E2E_API_URL ?? 'http://localhost:3001/api/v1'

test('impersonation persists through Settings and blocks password changes', async ({ page, request }) => {
  await login(page, accounts.superadmin)
  // The app shell requires onboarding, including for seeded admins.
  await page.goto('/app')
  if (new URL(page.url()).pathname === '/onboarding') {
    await page.getByRole('button', { name: 'Skip for now' }).click()
    await page.waitForURL((url) => url.pathname === '/app', { waitUntil: 'commit' })
  }
  await page.goto('/admin/users')

  await page.getByRole('textbox', { name: /search by name or email/i }).fill(accounts.teacher.email)
  await expect(page.getByRole('button').filter({ hasText: accounts.teacher.email })).toBeVisible()
  const actions = page.getByRole('button', { name: 'Open actions menu', exact: true })
  await expect(actions).toHaveCount(1)
  await actions.click()
  await page.getByRole('menuitem', { name: /impersonate/i }).click()

  await page.getByLabel(/reason/i).fill('P14 Security impersonation check')
  await page.getByRole('checkbox').check()
  const starting = page.waitForResponse(
    (response) =>
      response.url().endsWith('/admin/impersonation/start') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /start impersonation/i }).click()
  const started = await starting
  expect(started.ok(), 'Start impersonation returned HTTP ' + started.status()).toBe(true)
  const { accessToken } = (await started.json()) as { accessToken: string }

  let ended = false
  try {
    await page.waitForURL((url) => url.pathname === '/app', { waitUntil: 'commit' })
    const banner = page.getByRole('alert').filter({ hasText: /impersonating/i })
    await expect(banner).toBeVisible()

    // Client navigation keeps the in-memory impersonation context.
    await page.getByRole('button', { name: 'Account', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Settings', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Saved on this device' })).toBeVisible()
    await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('link', { name: 'Security' }).click()
    await expect(page).toHaveURL('/app/settings/security')
    await expect(banner).toBeVisible()
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { name: 'Password', exact: true })).toBeVisible({ timeout: 20000 })
    await expect(main.getByText(/password can.t be changed while/i)).toBeVisible()
    await expect(main.getByRole('button', { name: 'Change password' })).toHaveCount(0)

    await banner.getByRole('button', { name: /end impersonation/i }).click()
    await expect(banner).toHaveCount(0)
    ended = true
  } finally {
    if (!ended) {
      await request.post(API_BASE + '/admin/impersonation/end', {
        headers: { authorization: 'Bearer ' + accessToken },
      }).catch(() => {})
    }
  }
})
