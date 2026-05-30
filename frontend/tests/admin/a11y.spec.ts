import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { accounts, login } from './helpers'

/**
 * Accessibility audit of the admin pages. Logs in as a superadmin (so every
 * permission-gated surface renders) and runs axe against each route, failing on
 * serious/critical WCAG 2.0/2.1 A & AA violations — including colour contrast,
 * which the red-orange admin accent must satisfy.
 */
const PAGES = [
  '/admin/overview',
  '/admin/users',
  '/admin/audit',
  '/admin/permissions',
  '/admin/flags',
  '/admin/ai',
  '/admin/ops/queues',
  '/admin/ops/db',
  '/admin/ops/cache',
  '/admin/gdpr',
  '/admin/content',
]

test.describe('admin accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, accounts.superadmin, '/admin/overview')
  })

  for (const path of PAGES) {
    test(`no serious a11y violations: ${path}`, async ({ page }) => {
      await page.goto(path)
      // Let permission-gated content and data render before scanning.
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()

      const blocking = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      )
      if (blocking.length) {
        console.log(
          `\n[a11y] ${path} violations:\n` +
            blocking
              .map((v) => `  - ${v.id} (${v.impact}): ${v.nodes.length} node(s)\n    ${v.helpUrl}`)
              .join('\n'),
        )
      }
      expect(blocking, `serious/critical a11y violations on ${path}`).toEqual([])
    })
  }
})
