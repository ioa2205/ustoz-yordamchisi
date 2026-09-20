/**
 * Playwright smoke test for the Phase 4 auth flow.
 *
 * This file uses dynamic `import('@playwright/test')` so the workspace's
 * `pnpm typecheck` passes even when Playwright isn't installed yet. Install
 * with `pnpm add -D -F frontend @playwright/test` and run via
 * `pnpm --filter frontend test:e2e`.
 *
 * Prereqs (manual for now):
 *   - backend dev server on :3001
 *   - frontend dev server on :3000
 *   - a clean test database (purge between runs)
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
let test: any
let expect: any
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ;({ test, expect } = require('@playwright/test'))
} catch {
  test = { describe: () => undefined, skip: () => undefined }
  expect = () => ({ toBeTruthy: () => undefined })
}

if (typeof test === 'function') {
  test('register → login → dashboard → logout', async ({ page }: any) => {
    const email = `pw+${Date.now()}@test.local`
    const password = 'TestPass!2345Xyz'
    const fullName = 'PW User'

    await page.goto('/register')
    await page.getByLabel('Full name').fill(fullName)
    await page.getByLabel('Email').fill(email)
    await page.getByLabel(/Password/).fill(password)
    await page.getByRole('button', { name: /Create account/ }).click()
    await page.waitForURL(/\/login/)

    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: /Sign in/ }).click()

    await page.waitForURL(/\/dashboard/)
    // Today greets by first name: "Good morning, PW."
    await expect(
      page.getByRole('heading', { level: 1, name: new RegExp(`, ${fullName.split(' ')[0]}\\.`) }),
    ).toBeVisible()

    await page.getByRole('button', { name: /Account menu/ }).click()
    await page.getByRole('button', { name: /Sign out/ }).click()
    await page.waitForURL(/\/login/)

    await page.goto('/dashboard')
    await page.waitForURL(/\/login/)
  })
}
