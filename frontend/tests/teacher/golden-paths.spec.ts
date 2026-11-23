import { expect, test } from '@playwright/test'
import { accounts, login } from '../admin/helpers'

/**
 * Teacher-app golden paths.
 *
 * Closes the gap noted in Phase 19: the teacher journeys had `.e2e.ts` stubs in
 * `test/` that no runner executed (Vitest matches `*.spec.ts`; Playwright's
 * testDir is `tests/`). These specs run under the Playwright admin runner and,
 * besides smoke-testing the core workspace, regression-guard the navigation
 * fixes: every primary route must resolve, the sidebar must link to the real
 * routes (not the drifted `/lesson-copilot` / `/assessments` / `/class-scribe`),
 * and the unbuilt `/community` must stay de-listed.
 *
 * Selectors are kept resilient (response status, route URLs, element ids) so the
 * specs don't break on i18n copy changes. Requires the full stack + the seeded
 * teacher account (same prerequisites as the admin suite).
 */

/** Primary teacher routes reachable from the sidebar (post-fix hrefs). */
const PRIMARY_ROUTES = [
  '/app',
  '/app/week',
  '/app/classes',
  '/app/library',
  '/app/library?type=lesson',
  '/app/library?type=handout',
  '/app/library?type=slides',
  '/app/library?type=quiz',
  '/app/live',
] as const

/** Routes that drifted or were never built — must NOT be linked anywhere. */
const RETIRED_HREFS = ['/lesson-copilot', '/assessments', '/class-scribe', '/community'] as const

test.describe('teacher golden paths', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, accounts.teacher, '/app')
  })

  test('lands on the dashboard after sign-in', async ({ page }) => {
    await expect(page).toHaveURL(/\/app$/)
    await expect(page.locator('main')).toBeVisible()
  })

  test('every primary route resolves (no dead links)', async ({ page }) => {
    for (const route of PRIMARY_ROUTES) {
      const response = await page.goto(route)
      expect(response, `no response for ${route}`).not.toBeNull()
      // App Router renders not-found with a 404 status, so ok() catches a dead
      // route even though the shell still paints around it.
      expect(response!.ok(), `${route} returned ${response!.status()}`).toBeTruthy()
      await expect(page.locator('main')).toBeVisible()
    }
  })

  test('top bar links to the four destinations and hides retired routes', async ({ page }) => {
    // Desktop viewport shows the top-bar navigation (the phone bottom bar is hidden).
    const nav = page.locator('header nav')
    await expect(nav.locator('a')).toHaveCount(4)
    for (const href of ['/app', '/app/week', '/app/classes', '/app/library']) {
      await expect(nav.locator(`a[href="${href}"]`)).toBeVisible()
    }
    for (const href of RETIRED_HREFS) {
      await expect(nav.locator(`a[href="${href}"]`)).toHaveCount(0)
    }
  })

  test('lesson wizard route renders its form', async ({ page }) => {
    const response = await page.goto('/app/create?kind=lesson')
    expect(response!.ok(), `/app/create?kind=lesson returned ${response!.status()}`).toBeTruthy()
    // Field ids are stable across locales (the labels are translated).
    await expect(page.locator('main #subject')).toBeVisible()
    await expect(page.locator('main #topic')).toBeVisible()
  })

  test('the old /dashboard URL answers 307 to /app', async ({ request }) => {
    const res = await request.get('/dashboard', { maxRedirects: 0 })
    expect(res.status()).toBe(307)
    expect(new URL(res.headers()['location'] ?? '', 'http://x').pathname).toBe('/app')
  })
})
