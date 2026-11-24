import { expect, test } from '@playwright/test'
import { freshLogin, getAccessToken } from '../fixtures/auth'
import { seedClassroomWithStudents, apiGet } from '../fixtures/academic'

/**
 * Golden path 6: attendance — open the Journal attendance mode, toggle 3
 * statuses, then verify persistence both via a reload (UI) and a direct
 * backend API check.
 */
test('take attendance, toggle 3 statuses, verify via reload and API', async ({ page, request }) => {
  const acc = await freshLogin(page, request, '/app', 'Attendance Teacher')
  const skipBtn = page.getByRole('button', { name: /skip/i })
  await expect(skipBtn.or(page.getByRole('link', { name: /^today$/i }))).toBeVisible({
    timeout: 20_000,
  })
  if (await skipBtn.isVisible()) {
    await skipBtn.click()
    await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
  }

  const token = await getAccessToken(request, acc)
  const seeded = await seedClassroomWithStudents(request, token, { name: `Att ${Date.now()}` })

  await page.goto(`/app/classes/${seeded.classroomId}/journal?view=attendance`)

  // Roster rows for the date render (one row per student, with radiogroup toggles).
  for (const name of seeded.studentNames) {
    await expect(page.getByText(name, { exact: true })).toBeVisible({ timeout: 15_000 })
  }

  // --- Toggle 3 distinct statuses, one per student row ---
  const wanted: Array<{ name: string; status: 'Present' | 'Absent' | 'Late' }> = [
    { name: seeded.studentNames[0], status: 'Present' },
    { name: seeded.studentNames[1], status: 'Absent' },
    { name: seeded.studentNames[2], status: 'Late' },
  ]
  for (const w of wanted) {
    const group = page.getByRole('radiogroup', { name: new RegExp(w.name) })
    const resp = page.waitForResponse(
      (r) => /\/classrooms\/.+\/attendance$/.test(r.url()) && r.request().method() === 'POST',
    )
    await group.getByRole('radio', { name: new RegExp(`^${w.status}`, 'i') }).click()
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
  for (const w of wanted) {
    const group = page.getByRole('radiogroup', { name: new RegExp(w.name) })
    await expect(
      group.getByRole('radio', { name: new RegExp(`^${w.status}`, 'i') }),
    ).toHaveAttribute('aria-checked', 'true')
  }
})
