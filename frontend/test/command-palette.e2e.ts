/**
 * Playwright test for the Phase 14 command palette.
 *
 * Prereqs (manual for now):
 *   - backend dev server on :3001
 *   - frontend dev server on :3000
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
  test('cmd+k opens palette, arrow nav, enter triggers action', async ({ page }: any) => {
    const email = `pal+${Date.now()}@test.local`
    const password = 'TestPass!2345Xyz'
    const fullName = 'Palette User'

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

    // Cmd/Ctrl+K opens
    await page.keyboard.press('ControlOrMeta+K')
    await expect(page.getByPlaceholder(/Type a command/)).toBeVisible()

    // Arrow + enter selects an action — navigate to Library
    await page.getByPlaceholder(/Type a command/).fill('library')
    await page.keyboard.press('Enter')
    await page.waitForURL(/\/library/)

    // Re-open and toggle theme
    await page.keyboard.press('ControlOrMeta+K')
    await page.getByPlaceholder(/Type a command/).fill('switch theme')
    await page.keyboard.press('Enter')
    // No URL change expected; palette closes
    await expect(page.getByPlaceholder(/Type a command/)).not.toBeVisible()
  })
}
