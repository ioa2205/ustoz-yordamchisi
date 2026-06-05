import { expect, test } from '@playwright/test'
import { login, uniqueEmail, PASSWORD } from '../fixtures/auth'

/**
 * Golden path 1: register → (onboarding if any) → dashboard empty state.
 *
 * Deviation note: the app has NO dedicated onboarding route/flow (verified:
 * no /onboarding under frontend/src/app, and register's onSubmit pushes
 * straight to /dashboard). A freshly registered teacher lands on the dashboard
 * directly. The register page creates the account but does NOT establish a
 * session (it only calls /auth/register), so the post-register push to
 * /dashboard bounces back to /login via middleware; we then log in. We assert
 * the empty-state copy ("Your library is empty", "No classrooms") that the
 * dashboard renders for an account with no content.
 */
test('register a new teacher, then reach the dashboard empty state', async ({ page }) => {
  const email = uniqueEmail('onboard')
  const fullName = 'Onboard Teacher'

  // --- Register through the real form ---
  await page.goto('/register')
  await page.getByLabel(/full name/i).fill(fullName)
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/^password/i).fill(PASSWORD)

  // The register form fires POST /auth/register then router.push('/dashboard').
  // Wait for the API response so the account is committed before we log in
  // (otherwise the push can abort the in-flight request → login 401).
  const registerResp = page.waitForResponse(
    (r) => r.url().includes('/auth/register') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /create account/i }).click()
  const resp = await registerResp
  expect(resp.status(), 'registration should succeed').toBe(201)

  // --- Log in (establishes the NextAuth session) ---
  await login(page, { email, password: PASSWORD }, '/dashboard')
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 })

  // --- Dashboard renders + greets the new user ---
  // Target the heading specifically (the Next.js route announcer also mirrors
  // this text in an aria-live region, which would trip strict mode).
  await expect(page.getByRole('heading', { name: `Hello, ${fullName}` })).toBeVisible()
  await expect(page.getByText(/quick actions/i)).toBeVisible()

  // --- Empty state for a brand-new account ---
  // Recent library empty-state copy from messages/en/dashboard.json.
  await expect(page.getByText(/your library is empty/i)).toBeVisible()
  await expect(page.getByText(/don't have any classrooms yet/i)).toBeVisible()
})
