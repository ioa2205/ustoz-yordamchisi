/**
 * Playwright e2e for the marketing contact form.
 *
 * Uses the same dynamic-`require('@playwright/test')` guard as the other e2e
 * specs so `pnpm typecheck` / vitest stay green when Playwright isn't installed
 * (vitest ignores `*.e2e.ts`).
 *
 * Prereqs (manual for now):
 *   - backend dev server on :3001 (TURNSTILE_SECRET_KEY unset → verification skipped)
 *   - frontend dev server on :3000 (or set the Playwright baseURL)
 *   - a reachable database (the submission persists a ContactMessage row)
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
let test: any
let expect: any
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ;({ test, expect } = require('@playwright/test'))
} catch {
  test = { describe: () => undefined, skip: () => undefined }
  expect = () => ({ toBeVisible: () => undefined })
}

if (typeof test === 'function') {
  test('fills the contact form, submits, and sees the success state', async ({ page }: any) => {
    await page.goto('/contact')

    await page.getByLabel('Your name').fill('Playwright Tester')
    await page.getByLabel('Email').fill(`pw+${Date.now()}@test.local`)
    // Topic is a select, not a free-text field.
    await page.getByLabel('Topic').selectOption({ label: 'General question' })
    await page.getByLabel('Message').fill('This is an automated test message from Playwright.')

    await page.getByRole('button', { name: /Send message/i }).click()

    await expect(page.getByText(/Message sent/i)).toBeVisible()
  })

  test('shows validation errors when submitting an empty form', async ({ page }: any) => {
    await page.goto('/contact')
    const submit = page.getByRole('button', { name: /Send message/i })
    // Submitting is JS-only, so the button stays inert until hydration lands.
    await expect(submit).toBeEnabled()
    await submit.click()
    // The form must not navigate away, and must name the fields that failed.
    await expect(page).toHaveURL(/\/contact$/)
    await expect(page.getByText(/Message sent/i)).toHaveCount(0)
    await expect(page.getByText(/Please enter your name/i)).toBeVisible()
  })
}
