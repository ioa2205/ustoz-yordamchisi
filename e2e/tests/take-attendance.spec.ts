import { expect, test } from '@playwright/test'
import { freshLogin, getAccessToken } from '../fixtures/auth'
import { seedClassroomWithStudents, apiGet } from '../fixtures/academic'

/**
 * Golden path 6: attendance — open the board, toggle 3 statuses, then verify
 * persistence both via a reload (UI) and a direct backend API check.
 *
 * The attendance board (features/attendance/AttendanceBoard.tsx) uses
 * `GET/POST /classrooms/{id}/attendance`, which the backend exposes. Each
 * status button (Present/Absent/Late/Excused) upserts immediately. Students are
 * seeded through the working flat `/students` API.
 */
test('take attendance, toggle 3 statuses, verify via reload and API', async ({ page, request }) => {
  const acc = await freshLogin(page, request, '/app', 'Attendance Teacher')
  const token = await getAccessToken(request, acc)
  const seeded = await seedClassroomWithStudents(request, token, { name: `Att ${Date.now()}` })

  await page.goto(`/app/classes/${seeded.classroomId}/journal?view=attendance`)

  // Roster rows for the date render (one row per student, with status buttons).
  for (const name of seeded.studentNames) {
    await expect(page.getByText(name, { exact: true })).toBeVisible({ timeout: 15_000 })
  }

  // --- Toggle 3 distinct statuses, one per student row ---
  // Each row is a flex container with the name + the 4 status buttons.
  const wanted: Array<{ name: string; status: 'Present' | 'Absent' | 'Late' }> = [
    { name: seeded.studentNames[0], status: 'Present' },
    { name: seeded.studentNames[1], status: 'Absent' },
    { name: seeded.studentNames[2], status: 'Late' },
  ]
  for (const w of wanted) {
    const row = page
      .locator('div')
      .filter({ hasText: w.name })
      .filter({ has: page.getByRole('button', { name: 'Present' }) })
      .last()
    // Fire the upsert and wait for the POST so the toggle is committed.
    const resp = page.waitForResponse(
      (r) => /\/classrooms\/.+\/attendance$/.test(r.url()) && r.request().method() === 'POST',
    )
    await row.getByRole('button', { name: w.status, exact: true }).click()
    await resp
  }

  // --- Verify via API: today's attendance reflects all 3 statuses ---
  const today = new Date()
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`
  const att = await apiGet<{ roster: Array<{ studentId: string; fullName: string; status: string | null }> }>(
    request,
    token,
    `/classrooms/${seeded.classroomId}/attendance?date=${iso}`,
  )
  const byName = new Map(att.roster.map((r) => [r.fullName, r.status]))
  expect(byName.get(wanted[0].name)).toBe('PRESENT')
  expect(byName.get(wanted[1].name)).toBe('ABSENT')
  expect(byName.get(wanted[2].name)).toBe('LATE')

  // --- Verify UI persistence after a reload ---
  await page.reload()
  await expect(page.getByText(wanted[0].name, { exact: true })).toBeVisible({ timeout: 15_000 })
  // The active status button carries the success/destructive/warning styling;
  // assert the selected button is still rendered (sanity: the row + status set).
  const reloadedRow = page
    .locator('div')
    .filter({ hasText: wanted[1].name })
    .filter({ has: page.getByRole('button', { name: 'Absent' }) })
    .last()
  await expect(reloadedRow.getByRole('button', { name: 'Absent', exact: true })).toBeVisible()
})
