import { expect, test } from '@playwright/test'

const email = process.env.SMOKE_EMAIL
const password = process.env.SMOKE_PASSWORD

test('smoke account can log in and open the dashboard', async ({ page }) => {
  test.skip(!email || !password, 'SMOKE_EMAIL and SMOKE_PASSWORD are required')

  await page.goto('/login')
  await page.getByLabel(/email/i).fill(email!)
  await page.getByLabel(/password/i).fill(password!)
  await page.getByRole('button', { name: /log in|sign in|kirish|войти/i }).click()

  await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
  await expect(page).toHaveURL(/\/app(\/|\?|$)/)
})
