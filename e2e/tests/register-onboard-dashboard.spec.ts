import { expect, test } from '@playwright/test'
import { uniqueEmail, PASSWORD } from '../fixtures/auth'

/**
 * Golden path 1: register → onboarding → /app empty state + signed-in redirects.
 */
test('register a new teacher, complete onboarding, and reach the dashboard empty state', async ({
  page,
}) => {
  const email = uniqueEmail('onboard')
  const fullName = 'Onboard Teacher'

  // --- Register through the real form ---
  await page.goto('/register')
  await page.waitForLoadState('networkidle')
  await page.getByLabel(/full name/i).fill(fullName)
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/^password/i).fill(PASSWORD)

  const registerResp = page.waitForResponse(
    (r) => r.url().includes('/auth/register') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /create account/i }).click()
  const resp = await registerResp
  expect(resp.status(), 'registration should succeed').toBe(201)

  // --- Auto-signed-in and directed to /onboarding ---
  await page.waitForURL(/\/onboarding/, { timeout: 20_000 })
  await page.getByRole('button', { name: /skip/i }).click()

  // --- Lands on /app with empty states ---
  await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
  await expect(
    page.getByRole('heading', { name: /good (morning|afternoon|evening), Onboard/i }),
  ).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: /quick actions/i })).toBeVisible()
  await expect(page.getByText(/nothing on the calendar today/i)).toBeVisible()
  await expect(page.getByText(/no classes yet/i)).toBeVisible()

  // --- Signed-in visitors skip /login and see "Open app" on the landing ---
  await page.goto('/login')
  await expect(page).toHaveURL(/\/app(\/|\?|$)/)

  await page.goto('/')
  const openApp = page.getByRole('link', { name: /open app/i })
  await expect(openApp).toBeVisible()
  await expect(openApp).toHaveAttribute('href', '/app')
})
