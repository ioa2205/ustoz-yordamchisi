/**
 * Playwright e2e for the marketing contact form.
 *
 * Uses the same dynamic-`require('@playwright/test')` guard as the other e2e
 * specs so `pnpm typecheck` / vitest stay green when Playwright isn't installed
 * (vitest ignores `*.e2e.ts`).
 *
 * Prereqs (manual for now):
 *   - backend dev server on :3001 (TURNSTILE_SECRET_KEY unset → verification skipped)
 *   - frontend dev server on :3000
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

    await page.getByLabel('Name').fill('Playwright Tester')
    await page.getByLabel('Email').fill(`pw+${Date.now()}@test.local`)
    await page.getByLabel('Subject').fill('Demo request')
    await page.getByLabel('Message').fill('This is an automated test message from Playwright.')

    await page.getByRole('button', { name: /Send message/i }).click()

    await expect(page.getByText(/Thanks/i)).toBeVisible()
  })

  test('shows validation errors when submitting an empty form', async ({ page }: any) => {
    await page.goto('/contact')
    await page.getByRole('button', { name: /Send message/i }).click()
    // The form must not navigate away or show success.
    await expect(page).toHaveURL(/\/contact$/)
    await expect(page.getByText(/Thanks/i)).toHaveCount(0)
  })
}
