import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

/**
 * Permission gating: a SUPPORT user must NOT see role-change controls, the
 * role matrix, or kill-switch toggles; a SUPERADMIN sees everything. UI hides
 * (never disables) missing-permission controls.
 */
test.describe('admin permission gating', () => {
  test('SUPPORT cannot see privileged controls', async ({ page }) => {
    await login(page, accounts.support)

    // Permissions matrix is editable only by SUPERADMIN.
    await page.goto('/admin/permissions')
    await expect(page.getByText(/only a superadmin can edit/i)).toBeVisible()

    // No kill-switch toggle on flags for a non-killswitch role.
    await page.goto('/admin/flags')
    await expect(page.getByRole('button', { name: /kill switch/i })).toHaveCount(0)

    // Users list: SUPPORT has no schedule-delete (SUPERADMIN-only).
    await page.goto('/admin/users')
    await page.getByRole('button', { name: /open actions menu/i }).first().click()
    await expect(page.getByRole('menuitem', { name: /schedule delete/i })).toHaveCount(0)
  })

  test('SUPERADMIN sees privileged controls', async ({ page }) => {
    await login(page, accounts.superadmin)

    await page.goto('/admin/permissions')
    await expect(page.getByText(/role × permission matrix/i)).toBeVisible()
    // Matrix checkboxes are interactive for a superadmin.
    await expect(page.locator('input[type="checkbox"]').first()).toBeEnabled()

    await page.goto('/admin/flags')
    await expect(page.getByRole('button', { name: /kill switch/i }).first()).toBeVisible()

    await page.goto('/admin/users')
    await page.getByRole('button', { name: /open actions menu/i }).first().click()
    await expect(page.getByRole('menuitem', { name: /schedule delete/i })).toBeVisible()
  })
})
