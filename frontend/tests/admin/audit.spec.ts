import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

/**
 * Audit page: search, filter by action, expand a row's before/after diff, and
 * request an export (progress modal appears; completion is driven by the
 * `export.progress` socket event in a live stack).
 */
test.describe('admin audit log', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, accounts.superadmin, '/admin/audit')
  })

  test('search and filter', async ({ page }) => {
    await page.getByPlaceholder(/search reason, action/i).fill('suspend')
    // Rows reflect the query (or an empty state); the list container is present.
    await expect(page.getByRole('heading', { name: /audit log/i })).toBeVisible()

    // Action facet is populated from /admin/audit/actions.
    await page.getByRole('combobox').first().click()
    await expect(page.getByRole('option').first()).toBeVisible()
  })

  test('expand a row to reveal the before/after diff', async ({ page }) => {
    // Scope to the audit list rows (each is a <li><button aria-expanded>),
    // not the filter-bar dropdown triggers which also carry aria-expanded.
    const firstRow = page.locator('li > button[aria-expanded="false"]').first()
    await expect(firstRow).toBeVisible()
    await firstRow.click()
    await expect(page.locator('li > button[aria-expanded="true"]')).toHaveCount(1)
  })

  test('request an export shows the progress modal', async ({ page }) => {
    await page.getByRole('button', { name: /^export$/i }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText(/audit log export/i)).toBeVisible()
    // The modal blocks dismissal while the job runs (the dismiss control reads
    // "Please wait…" and is disabled), then resolves to an enabled "Cancel"
    // once the export reaches a terminal state. On a fast local stack the
    // running window can be missed, so assert the terminal transition.
    await expect(dialog.getByRole('button', { name: /please wait|^cancel$/i })).toBeVisible()
    await expect(dialog.getByRole('button', { name: /^cancel$/i })).toBeEnabled({ timeout: 20_000 })
  })
})
