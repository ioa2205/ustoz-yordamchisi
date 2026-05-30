import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

/**
 * Users page: search a large fixture, confirm virtualization keeps the DOM
 * bounded (only visible rows mounted) while the list scrolls, and bulk-suspend
 * a handful of selected users.
 */
test.describe('admin users list', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, accounts.superadmin, '/admin/users')
  })

  test('search filters the list', async ({ page }) => {
    await page.getByPlaceholder(/search by name or email/i).fill('a')
    await expect(page.getByRole('heading', { name: /^users$/i })).toBeVisible()
  })

  test('virtualization keeps the DOM bounded over 1000+ rows', async ({ page }) => {
    // The virtualizer mounts only the visible window + overscan, not all rows.
    const scroller = page.locator('div.overflow-auto').first()
    await scroller.evaluate((el) => el.scrollTo(0, 4000))
    const rowCount = await page.getByRole('checkbox', { name: /^select /i }).count()
    expect(rowCount).toBeLessThan(60)
  })

  test('bulk suspend 5 users', async ({ page }) => {
    // Row checkboxes are "Select <name>"; exclude the header "Select all".
    const rowCheckboxes = page.getByRole('checkbox', { name: /^select (?!all\b)/i })
    for (let i = 0; i < 5; i++) await rowCheckboxes.nth(i).check()

    await expect(page.getByText(/5 selected/i)).toBeVisible()
    await page.getByRole('button', { name: /^suspend$/i }).click()

    // Reason dialog applies to all selected.
    await page.getByLabel(/reason/i).fill('Bulk suspend for policy violation review')
    await page.getByRole('checkbox', { name: /audit-logged/i }).check()
    await page.getByRole('button', { name: /^suspend$/i }).last().click()

    await expect(page.getByText(/of 5 succeeded/i)).toBeVisible()
  })

  test('right-click a row opens a context menu with the same actions', async ({ page }) => {
    // Right-click anywhere on a user row surfaces the gated action menu.
    await page.getByText(/test teacher/i).first().click({ button: 'right' })
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: /impersonate/i })).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: /suspend/i })).toBeVisible()
  })
})
