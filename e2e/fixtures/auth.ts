import { expect, type APIRequestContext, type Page } from '@playwright/test'

/**
 * Shared E2E helpers for the golden-path suite.
 *
 * The app is i18n'd (next-intl, default locale `en`). Selectors use the English
 * labels from frontend/messages/en/*.json, plus role/label matchers that are
 * tolerant of ru/uz where the admin suite already does so.
 */

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001/api/v1'

export const PASSWORD = process.env.E2E_PASSWORD ?? 'Password123!'

/** Seeded deterministic accounts (backend prisma/seed-e2e.ts). */
export const accounts = {
  superadmin: {
    email: process.env.E2E_SUPERADMIN_EMAIL ?? 'superadmin@ustoz.test',
    password: process.env.E2E_SUPERADMIN_PASSWORD ?? PASSWORD,
  },
  support: {
    email: process.env.E2E_SUPPORT_EMAIL ?? 'support@ustoz.test',
    password: process.env.E2E_SUPPORT_PASSWORD ?? PASSWORD,
  },
  teacher: {
    email: process.env.E2E_TEACHER_EMAIL ?? 'teacher@ustoz.test',
    password: process.env.E2E_TEACHER_PASSWORD ?? PASSWORD,
  },
}

/** A unique email for a fresh registration. */
export function uniqueEmail(prefix = 'pw'): string {
  return `${prefix}+${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.local`
}

/**
 * Registers a brand-new teacher account through the backend REST API, returning
 * the credentials. Faster + more deterministic than driving the register form,
 * and avoids depending on register's post-submit redirect behaviour. The
 * account is a normal TEACHER.
 */
export async function registerViaApi(
  request: APIRequestContext,
  opts: { fullName?: string; email?: string; password?: string } = {},
): Promise<{ email: string; password: string; fullName: string }> {
  const email = opts.email ?? uniqueEmail()
  const password = opts.password ?? PASSWORD
  const fullName = opts.fullName ?? 'PW Golden User'
  const res = await request.post(`${API_URL}/auth/register`, {
    data: { fullName, email, password },
  })
  if (!res.ok()) {
    throw new Error(`register failed ${res.status()}: ${await res.text()}`)
  }
  return { email, password, fullName }
}

/** Logs in through the credentials form and waits for navigation off /login. */
export async function login(
  page: Page,
  account: { email: string; password: string },
  next = '/dashboard',
): Promise<void> {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  // The login form is a client component using next-auth's signIn(); clicking
  // before it hydrates would do a native form submit and land on
  // /api/auth/error. Give hydration a brief settle so the handler attaches.
  await page.getByRole('button', { name: /log in|sign in|kirish|войти/i }).waitFor()
  await page.waitForTimeout(800)
  await page.getByLabel(/email/i).fill(account.email)
  await page.getByLabel(/password/i).fill(account.password)
  await page.getByRole('button', { name: /log in|sign in|kirish|войти/i }).click()
  // Post-login navigation is a client-side router.push, so don't wait for a
  // fresh `load` event (it won't fire) — wait for the URL to leave /login.
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), {
    timeout: 20_000,
    waitUntil: 'commit',
  })
}

/**
 * Registers a fresh account via the API then logs in through the UI. Returns the
 * account. This is the standard "I am a logged-in fresh teacher" entrypoint.
 */
export async function freshLogin(
  page: Page,
  request: APIRequestContext,
  next = '/dashboard',
  fullName = 'PW Golden User',
): Promise<{ email: string; password: string; fullName: string }> {
  const acc = await registerViaApi(request, { fullName })
  await login(page, acc, next)
  return acc
}

/**
 * Returns a backend bearer token for the given credentials, for direct API
 * assertions (e.g. verifying attendance persisted). Uses the same /auth/login
 * the frontend's Credentials provider calls.
 */
export async function getAccessToken(
  request: APIRequestContext,
  account: { email: string; password: string },
): Promise<string> {
  const res = await request.post(`${API_URL}/auth/login`, {
    data: { email: account.email, password: account.password },
  })
  expect(res.ok(), `login for token failed: ${res.status()} ${await res.text()}`).toBeTruthy()
  const body = (await res.json()) as { accessToken?: string }
  if (!body.accessToken) throw new Error('no accessToken in login response')
  return body.accessToken
}
