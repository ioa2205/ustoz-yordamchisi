import { expect, test } from '@playwright/test'
import { freshLogin, getAccessToken } from '../fixtures/auth'
import { seedClassroomWithStudents, createAssignment } from '../fixtures/academic'

/**
 * Golden path 5: gradebook — bulk-paste 3 grades, assert visible, then trigger
 * the "reason for change" modal by editing an existing grade.
 *
 * Setup (classroom + 3 students + 1 assignment) is seeded via the working flat
 * backend API (see create-classroom-enroll.spec for the roster-route mismatch
 * note). The gradebook itself uses `/classrooms/{id}/gradebook` + `/grades*`,
 * which the backend exposes, so the grid drives the real UI.
 *
 * The grid is a custom keyboard/clipboard spreadsheet (features/grades/
 * GradebookGrid.tsx): clicking a cell makes it active; typing a digit starts an
 * edit; Enter commits (a fresh cell → upsert, no reason). Editing an
 * already-scored cell routes through the ReasonModal (PATCH /grades/:id).
 */
test('bulk-paste grades into the gradebook and edit one via the reason modal', async ({
  page,
  request,
}) => {
  const acc = await freshLogin(page, request, '/app', 'Gradebook Teacher')
  const token = await getAccessToken(request, acc)
  const seeded = await seedClassroomWithStudents(request, token, { name: `GB ${Date.now()}` })
  await createAssignment(request, token, seeded.classroomId, { title: 'Quiz 1', maxScore: 100 })

  await page.goto(`/app/classes/${seeded.classroomId}/journal?view=marks`)

  // Grid mounts with the assignment column + 3 student rows.
  await expect(page.getByText('Quiz 1')).toBeVisible({ timeout: 15_000 })
  for (const name of seeded.studentNames) {
    await expect(page.getByText(name).first()).toBeVisible()
  }

  const grid = page.locator('div.overflow-auto').first()
  await grid.click() // focus the grid

  // --- Bulk-paste 3 grades down the assignment column ---
  // Activate the top-left grade cell, then dispatch a real paste event so the
  // grid's onPaste handler (parsePasteGrid -> POST /grades/bulk) runs.
  await page.keyboard.press('ArrowRight') // move off student col into first grade cell
  await page.keyboard.press('ArrowLeft')
  // Select the first grade cell explicitly via mouse for determinism.
  // Cells are the bordered divs after the sticky student column.
  await page.keyboard.press('ArrowDown') // ensure active cell is set (0,0)
  await page.keyboard.press('ArrowUp')

  const pasted = ['90', '85', '78']
  await grid.evaluate((el, text) => {
    const dt = new DataTransfer()
    dt.setData('text/plain', text)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  }, pasted.join('\n'))

  // The three scores become visible in the grid.
  for (const score of pasted) {
    await expect(page.locator('div.overflow-auto').first().getByText(score, { exact: true })).toBeVisible({
      timeout: 15_000,
    })
  }

  // Reload so the grid replaces the optimistic-paste cells (whose ids are
  // client-side `optimistic:*` placeholders) with the persisted grades and
  // their real ids — otherwise editing an existing grade PATCHes a fake id and
  // 404s. After reload the scores are still present (proves persistence).
  await page.reload()
  await expect(page.getByText('Quiz 1')).toBeVisible({ timeout: 15_000 })
  for (const score of pasted) {
    await expect(
      page.locator('div.overflow-auto').first().getByText(score, { exact: true }),
    ).toBeVisible({ timeout: 15_000 })
  }

  // --- Edit an existing grade -> reason modal ---
  // Double-click the first scored cell to edit it; change the value; Enter.
  const firstScore = page.locator('div.overflow-auto').first().getByText('90', { exact: true }).first()
  await firstScore.dblclick()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('95')
  await page.keyboard.press('Enter')

  // Editing an existing grade requires a reason -> ReasonModal.
  const reasonDialog = page.getByRole('dialog')
  await expect(reasonDialog.getByText(/reason for change/i)).toBeVisible({ timeout: 10_000 })
  await expect(reasonDialog.getByRole('button', { name: /save change/i })).toBeVisible()

  // Save it (default reason CORRECTION) and confirm the edit lands. The save
  // PATCHes /grades/:id then invalidates the gradebook query, so allow time for
  // the re-fetch + re-render to surface the new score.
  await reasonDialog.getByRole('button', { name: /save change/i }).click()
  await expect(reasonDialog).not.toBeVisible()
  await expect(
    page.locator('div.overflow-auto').first().getByText('95', { exact: true }),
  ).toBeVisible({ timeout: 20_000 })
})
