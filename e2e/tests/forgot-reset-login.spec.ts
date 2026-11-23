import { expect, test } from '@playwright/test'
import { API_URL, getAccessToken, login, registerViaApi } from '../fixtures/auth'

/**
 * Golden path 9: logout → forgot-password → reset-password page → log back in.
 *
 * E2E has no inbox for the reset token, so this asserts:
 *   - forgot-password succeeds (202) and reaches the "Check your inbox" state;
 *   - /reset-password?token=e2e-fake-token strips the token from the URL,
 *     submits `{ token, password }`, receives 400 and shows the expired-link state;
 *   - the original credentials still log in cleanly.
 */
test('logout, request password reset, render reset page, then log back in', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000)
  const acc = await registerViaApi(request, { fullName: 'Reset Flow User' })
  const token = await getAccessToken(request, acc)
  const onboardRes = await request.patch(`${API_URL}/users/me/profile/complete-onboarding`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  expect(onboardRes.ok(), 'complete onboarding for test user').toBeTruthy()

  await login(page, acc, '/app')
  await expect(page).toHaveURL(/\/app(\/|\?|$)/)

  // --- Logout via the account menu ---
  await page.getByRole('button', { name: /account/i }).click()
  await page.getByRole('menuitem', { name: /sign out/i }).click()
  await page.waitForURL(/\/login/, { timeout: 20_000, waitUntil: 'commit' })

  // --- Forgot password ---
  await page.goto('/forgot-password')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('heading', { name: /let's get you back in/i })).toBeVisible()
  const forgotReq = page.waitForResponse(
    (r) => r.url().includes('/auth/password/forgot') && r.request().method() === 'POST',
  )
  await page.getByLabel(/email/i).fill(acc.email)
  await page.getByRole('button', { name: /send reset link/i }).click()
  const fr = await forgotReq
  expect(fr.status(), 'forgot-password accepted').toBe(202)
  await expect(page.getByRole('heading', { name: /check your inbox/i })).toBeVisible()

  // --- Reset-password page with an invalid token ---
  await page.goto('/reset-password?token=e2e-fake-token', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: /choose a new password/i })).toBeVisible({
    timeout: 15_000,
  })
  // Token must be stripped from the address bar once read.
  await expect(page).toHaveURL(/\/reset-password$/)
  expect(new URL(page.url()).search).toBe('')

  await page.locator('main').getByLabel(/new password/i).fill('AnotherPass123!Xyz')
  await page.locator('main').getByLabel(/repeat password/i).fill('AnotherPass123!Xyz')
  const resetReq = page.waitForResponse(
    (r) => r.url().includes('/auth/password/reset') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /update password/i }).click()
  const rr = await resetReq
  expect(rr.status(), 'fake reset token rejected').toBe(400)
  await expect(page.getByRole('heading', { name: /this link no longer works/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /send reset link/i })).toHaveAttribute(
    'href',
    '/forgot-password',
  )

  // --- Log back in with the original credentials ---
  await login(page, acc, '/app')
  await expect(page).toHaveURL(/\/app(\/|\?|$)/)
  await expect(
    page.getByRole('heading', { name: /good (morning|afternoon|evening), Reset/i }),
  ).toBeVisible({ timeout: 15_000 })
})
