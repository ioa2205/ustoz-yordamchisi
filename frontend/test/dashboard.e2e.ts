/**
 * Playwright smoke test for Today (the dashboard).
 *
 * Prereqs (manual for now):
 *   - backend dev server on :3001, seeded with `prisma/seed-e2e.ts`
 *   - frontend dev server on :3000
 *
 * Signs in as the seeded teacher rather than registering: a brand-new account
 * is sent through onboarding first, which is its own test.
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
  test('Today renders its four blocks and a quick action navigates', async ({ page }: any) => {
    await page.goto('/login')
    await page.getByLabel('Email').fill('teacher@ustoz.test')
    await page.getByLabel('Password').fill('Password123!')
    await page.getByRole('button', { name: /Sign in/ }).click()
    await page.waitForURL(/\/(dashboard|onboarding)/)
    if (page.url().includes('/onboarding')) {
      await page.getByRole('button', { name: /Skip for now/ }).click()
      await page.waitForURL(/\/dashboard/)
    }

    // "Good morning, E2E." — greeted by first name.
    await expect(page.getByRole('heading', { level: 1, name: /, E2E\./ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Today.s schedule/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Quick actions' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible()

    // The rail marks Today as the current page.
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Today' }),
    ).toHaveAttribute('aria-current', 'page')

    await page.getByRole('link', { name: /Create a lesson plan/ }).click()
    await page.waitForURL(/\/lessons\/new/)
  })
}
