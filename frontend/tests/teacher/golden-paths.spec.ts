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
  '/dashboard',
  '/library',
  '/calendar',
  '/lessons',
  '/resources',
  '/presentations',
  '/quizzes',
  '/live-class',
  '/classrooms',
  '/gradebook',
  '/interventions',
] as const

/** Routes that drifted or were never built — must NOT be linked anywhere. */
const RETIRED_HREFS = ['/lesson-copilot', '/assessments', '/class-scribe', '/community'] as const

test.describe('teacher golden paths', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, accounts.teacher, '/dashboard')
  })

  test('lands on the dashboard after sign-in', async ({ page }) => {
    await expect(page).toHaveURL(/\/dashboard$/)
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

  test('sidebar links to the real routes and hides retired ones', async ({ page }) => {
    // Desktop viewport shows the persistent <aside> sidebar.
    const sidebar = page.locator('aside')
    for (const href of ['/lessons', '/quizzes', '/live-class', '/library', '/classrooms', '/gradebook']) {
      await expect(sidebar.locator(`a[href="${href}"]`).first()).toBeVisible()
    }
    for (const href of RETIRED_HREFS) {
      await expect(sidebar.locator(`a[href="${href}"]`)).toHaveCount(0)
    }
  })

  test('lesson wizard route renders its form', async ({ page }) => {
    const response = await page.goto('/lessons/new')
    expect(response!.ok(), `/lessons/new returned ${response!.status()}`).toBeTruthy()
    // Field ids are stable across locales (the labels are translated).
    await expect(page.locator('#subject')).toBeVisible()
    await expect(page.locator('#topic')).toBeVisible()
  })
})
