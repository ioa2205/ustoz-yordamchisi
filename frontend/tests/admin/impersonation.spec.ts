import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

/**
 * Impersonation flow: start → banner visible across the public app →
 * destructive action hidden while impersonating → end → banner gone.
 */
test('impersonation banner spans the public app and gates destructive actions', async ({
  page,
}) => {
  await login(page, accounts.superadmin)
  await page.goto('/admin/users')

  // Open the first user's action menu and start impersonation.
  await page.getByRole('button', { name: /open actions menu/i }).first().click()
  await page.getByRole('menuitem', { name: /impersonate/i }).click()

  // Reason dialog: fill reason + acknowledge, then confirm.
  await page.getByLabel(/reason/i).fill('Investigating a support ticket #1234')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: /start impersonation/i }).click()

  // Lands in the public app with the persistent red banner.
  await page.waitForURL('**/dashboard')
  const banner = page.getByRole('alert').filter({ hasText: /impersonating/i })
  await expect(banner).toBeVisible()

  // A destructive self-service action (delete account) is hidden while impersonating.
  await page.goto('/settings/security')
  await expect(page.getByRole('button', { name: /delete account/i })).toHaveCount(0)

  // End impersonation from the banner → banner disappears.
  await banner.getByRole('button', { name: /end impersonation/i }).click()
  await expect(page.getByRole('alert').filter({ hasText: /impersonating/i })).toHaveCount(0)
})
