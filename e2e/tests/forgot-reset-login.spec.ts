import { expect, test } from '@playwright/test'
import { freshLogin, login } from '../fixtures/auth'

/**
 * Golden path 9: logout → forgot-password → reset-password page → log back in.
 *
 * Per the brief, the backend password reset cannot complete without a real
 * emailed token (forgot returns 202 {status:queued}; reset requires a valid
 * token). So we assert: the forgot-password request succeeds and shows the
 * "instructions are on the way" state, the reset-password page renders its form,
 * and the user can log back in with their original credentials.
 */
test('logout, request password reset, render reset page, then log back in', async ({
  page,
  request,
}) => {
  // Many sequential navigations + cold page compiles — give it headroom.
  test.setTimeout(120_000)
  const acc = await freshLogin(page, request, '/dashboard', 'Reset Flow User')
  await expect(page).toHaveURL(/\/dashboard/)

  // --- Logout via the user menu (avatar dropdown -> Log out) ---
  await page.getByRole('button', { name: /profile/i }).click()
  await page.getByRole('menuitem', { name: /log out/i }).click()
  await page.waitForURL(/\/login/, { timeout: 20_000, waitUntil: 'commit' })

  // --- Forgot password ---
  await page.goto('/forgot-password')
  await expect(page.getByRole('heading', { name: /reset your password/i })).toBeVisible()
  const forgotReq = page.waitForResponse(
    (r) => r.url().includes('/auth/password/forgot') && r.request().method() === 'POST',
  )
  await page.getByLabel(/email/i).fill(acc.email)
  await page.getByRole('button', { name: /send reset link/i }).click()
  const fr = await forgotReq
  expect(fr.status(), 'forgot-password accepted').toBe(202)
  // The UI confirms the request regardless of whether the account exists.
  await expect(page.getByText(/instructions are on the way/i)).toBeVisible()

  // --- Reset-password page renders (no real token available in E2E) ---
  await page.goto(
    '/reset-password?email=' + encodeURIComponent(acc.email) + '&token=e2e-fake-token',
    { waitUntil: 'domcontentloaded' },
  )
  await expect(page.getByRole('heading', { name: /choose a new password/i })).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByLabel(/new password/i)).toBeVisible()
  await expect(page.getByRole('button', { name: /reset password/i })).toBeVisible()
  // Submitting with a non-real token does not log us in or crash the page.
  await page.getByLabel(/new password/i).fill('AnotherPass123!Xyz')
  await page.getByRole('button', { name: /reset password/i }).click()
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(/\/reset-password/)

  // --- Log back in with the original credentials ---
  await login(page, acc, '/dashboard')
  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByText(/Hello, Reset Flow User/)).toBeVisible({ timeout: 15_000 })
})
