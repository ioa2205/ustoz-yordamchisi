import { expect, test } from '@playwright/test'
import { freshLogin, getAccessToken } from '../fixtures/auth'
import { apiGet, apiPost } from '../fixtures/academic'

/**
 * Golden path 4: create a classroom, enroll 3 students, assert the Students tab
 * and drawer plus backend persistence.
 */
test('create a classroom (UI) and enroll 3 students (UI + API)', async ({
  page,
  request,
}) => {
  const acc = await freshLogin(page, request, '/app/classes', 'Classroom Owner')
  const skipBtn = page.getByRole('button', { name: /skip/i })
  const addBtn = page.getByRole('button', { name: /add class/i }).first()
  await expect(skipBtn.or(addBtn)).toBeVisible({ timeout: 20_000 })
  if (await skipBtn.isVisible()) {
    await skipBtn.click()
    await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
    await page.goto('/app/classes')
  }
  await expect(page).toHaveURL(/\/app\/classes/)

  // --- Create classroom through the real dialog ---
  await addBtn.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: /add class/i })).toBeVisible()
  const name = `Algebra II ${Date.now()}`
  await dialog.getByLabel(/^name/i).fill(name)
  await dialog.getByLabel(/^subject/i).fill('Mathematics')
  await dialog.getByLabel(/grade level/i).selectOption('9')
  await dialog.getByRole('button', { name: /^create$/i }).click()

  // Routed to the new classroom overview: /app/classes/<id> (client-side nav).
  await expect(page).toHaveURL(/\/app\/classes\/[a-z0-9]+/i, { timeout: 20_000 })
  const classroomId = page.url().match(/\/app\/classes\/([a-z0-9]+)/i)?.[1]
  expect(classroomId, 'classroom id from URL').toBeTruthy()

  // The class frame renders the five tabs (Overview, Students, Journal, Plan, Support).
  const studentsTab = page.getByRole('link', { name: /^students$/i })
  await expect(studentsTab).toBeVisible()

  // --- Enroll 3 students via the backend API and verify both UI and API ---
  const token = await getAccessToken(request, acc)
  const students = ['Ali Valiyev', 'Madina Karimova', 'Bobur Rustamov']
  for (const fullName of students) {
    await apiPost(request, token, '/students', { fullName, classroomId })
  }

  const roster = await apiGet<{ items?: Array<{ fullName: string }>; data?: Array<{ fullName: string }> }>(
    request,
    token,
    `/students?classroomId=${classroomId}&limit=50`,
  )
  const rows = roster.items ?? roster.data ?? []
  const names = rows.map((r) => r.fullName)
  for (const s of students) expect(names).toContain(s)
  expect(rows.length).toBeGreaterThanOrEqual(3)

  await studentsTab.click()
  await expect(page).toHaveURL(new RegExp(`/app/classes/${classroomId}/students`))
  for (const fullName of students) {
    await expect(
      page.getByRole('button', { name: new RegExp(`view details for ${fullName}`, 'i') }),
    ).toBeVisible({
      timeout: 15_000,
    })
  }

  await page.getByRole('button', { name: /view details for ali valiyev/i }).click()
  const drawer = page.getByRole('dialog')
  await expect(drawer.getByRole('heading', { name: /ali valiyev/i })).toBeVisible()
  await expect(drawer.getByRole('link', { name: /open profile/i })).toBeVisible()
})
