import { expect, test } from '@playwright/test'
import { accounts, getAccessToken, login } from '../fixtures/auth'
import { apiGet } from '../fixtures/academic'
import { API_URL } from '../fixtures/auth'

interface ContactMessage {
  id: number
  subject: string | null
  message: string
  read: boolean
}
interface ContactList {
  data: ContactMessage[]
}

/**
 * Golden path 10: a contact message is created, then a superadmin moderates it
 * unread → read.
 *
 * SHIPPED-BEHAVIOUR DEVIATION (documented honestly): there is NO admin UI for
 * contact messages. The backend exposes `GET /admin/contact-messages` and
 * `PATCH /admin/contact-messages/:id/read` (admin-contact-messages.controller),
 * but no admin page is wired to them (the /admin/content page only moderates
 * community posts). So the message is submitted through the REAL public contact
 * form UI, and the unread → read moderation is performed via the shipped admin
 * API authenticated as the seeded superadmin (we still log in as superadmin
 * through the UI to prove that path). Inventing an admin contact UI is out of
 * scope.
 */
test('submit a contact message (UI) and moderate it unread → read as superadmin', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000)
  const subject = `E2E Contact ${Date.now()}`

  // --- Create the message via the real public contact form ---
  await page.goto('/contact')
  await expect(page.getByRole('button', { name: /send message/i })).toBeVisible()
  // The marketing ContactForm is a client component; if we interact before it
  // hydrates, the browser does a native GET form submit instead of the React
  // fetch. Give hydration a brief settle so the onSubmit handler is attached.
  await page.waitForTimeout(1000)

  await page.getByLabel('Name').fill('E2E Reporter')
  await page.getByLabel('Email').fill('reporter@test.local')
  await page.getByLabel('Subject').fill(subject)
  await page.getByLabel('Message').fill('Please review this automated contact message.')

  const contactReq = page.waitForResponse(
    (r) => r.url().endsWith('/contact') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /send message/i }).click()
  expect((await contactReq).status()).toBe(201)
  await expect(page.getByText(/thanks/i)).toBeVisible()

  // --- Log in as superadmin through the UI (admin-tier auth path) ---
  await login(page, accounts.superadmin, '/admin/overview')
  await expect(page).toHaveURL(/\/admin/)

  // --- Moderate unread → read via the shipped admin API ---
  const token = await getAccessToken(request, accounts.superadmin)

  // The message is present and unread.
  const unread = await apiGet<ContactList>(request, token, '/admin/contact-messages?unread=true&limit=50')
  const mine = unread.data.find((m) => m.subject === subject)
  expect(mine, 'submitted message appears in the unread list').toBeTruthy()
  expect(mine!.read).toBe(false)

  // Toggle it read.
  const patch = await request.patch(`${API_URL}/admin/contact-messages/${mine!.id}/read`, {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(patch.ok(), `mark-read failed: ${patch.status()}`).toBeTruthy()
  const updated = (await patch.json()) as ContactMessage
  expect(updated.read).toBe(true)

  // And it's no longer in the unread list.
  const afterUnread = await apiGet<ContactList>(
    request,
    token,
    '/admin/contact-messages?unread=true&limit=50',
  )
  expect(afterUnread.data.some((m) => m.id === mine!.id)).toBe(false)
})
