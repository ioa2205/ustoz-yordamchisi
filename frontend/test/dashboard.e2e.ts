/**
 * Playwright smoke test for the Phase 14 dashboard.
 *
 * Prereqs (manual for now):
 *   - backend dev server on :3001
 *   - frontend dev server on :3000
 *   - a clean test database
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
  test('dashboard renders sections + quick action navigates', async ({ page }: any) => {
    const email = `dash+${Date.now()}@test.local`
    const password = 'TestPass!2345Xyz'
    const fullName = 'Dash User'

    await page.goto('/register')
    await page.getByLabel('Full name').fill(fullName)
    await page.getByLabel('Email').fill(email)
    await page.getByLabel(/Password/).fill(password)
    await page.getByRole('button', { name: /Create account/ }).click()
    await page.waitForURL(/\/login/)

    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: /Log in/ }).click()
    await page.waitForURL(/\/dashboard/)

    await expect(page.getByText(`Hello, ${fullName}`)).toBeVisible()
    await expect(page.getByText("Today's classes")).toBeVisible()
    await expect(page.getByText('Recent library')).toBeVisible()
    await expect(page.getByText('Classrooms', { exact: false })).toBeVisible()
    await expect(page.getByText('Quick actions')).toBeVisible()

    // Quick action navigates
    await page.getByRole('link', { name: /Plan a lesson/ }).click()
    await page.waitForURL(/\/lesson-copilot/)
  })
}
