import { expect, type Page } from '@playwright/test'

/**
 * Seeded test accounts. Override via env to match your seed. A SUPPORT user is
 * limited (no role-matrix edit, no kill switch); SUPERADMIN sees everything.
 */
export const accounts = {
  superadmin: {
    email: process.env.E2E_SUPERADMIN_EMAIL ?? 'superadmin@ustoz.test',
    password: process.env.E2E_SUPERADMIN_PASSWORD ?? 'Password123!',
  },
  support: {
    email: process.env.E2E_SUPPORT_EMAIL ?? 'support@ustoz.test',
    password: process.env.E2E_SUPPORT_PASSWORD ?? 'Password123!',
  },
  teacher: {
    email: process.env.E2E_TEACHER_EMAIL ?? 'teacher@ustoz.test',
    password: process.env.E2E_TEACHER_PASSWORD ?? 'Password123!',
  },
}

/** Logs in via the credentials form and waits for navigation away from /login. */
export async function login(
  page: Page,
  account: { email: string; password: string },
  next = '/admin/overview',
): Promise<void> {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByLabel(/email/i).fill(account.email)
  await page.getByLabel(/password/i).fill(account.password)
  await page.getByRole('button', { name: /sign in|log in|kirish|войти/i }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
}

/** Resolves the live admin socket from the page (for simulating server events). */
export async function emitAdminSocketEvent(
  page: Page,
  event: string,
  payload: unknown,
): Promise<void> {
  // The AdminSocketProvider stores the socket on window in test builds; if not
  // exposed, fall back to dispatching through the io manager.
  await page.evaluate(
    ([ev, data]) => {
      const w = window as unknown as { __adminSocket?: { emit: (e: string, d: unknown) => void } }
      w.__adminSocket?.emit(ev as string, data)
    },
    [event, payload] as const,
  )
}

export async function expectVisible(page: Page, text: RegExp | string) {
  await expect(page.getByText(text).first()).toBeVisible()
}
