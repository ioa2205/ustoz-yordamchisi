import { expect, test } from '@playwright/test'
import { freshLogin, getAccessToken } from '../fixtures/auth'
import { seedClassroomWithStudents, createAssignment } from '../fixtures/academic'

/**
 * Golden path 5: marks — bulk-paste 3 grades into the Journal marks grid,
 * assert visible and persisted after reload, then trigger the "Reason for
 * change" dialog by editing an existing mark.
 */
test('bulk-paste grades into the gradebook and edit one via the reason modal', async ({
  page,
  request,
}) => {
  const acc = await freshLogin(page, request, '/app', 'Gradebook Teacher')
  const skipBtn = page.getByRole('button', { name: /skip/i })
  await expect(skipBtn.or(page.getByRole('link', { name: /^today$/i }))).toBeVisible({
    timeout: 20_000,
  })
  if (await skipBtn.isVisible()) {
    await skipBtn.click()
    await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
  }

  const token = await getAccessToken(request, acc)
  const seeded = await seedClassroomWithStudents(request, token, { name: `GB ${Date.now()}` })
  await createAssignment(request, token, seeded.classroomId, { title: 'Quiz 1', maxScore: 100 })

  await page.goto(`/app/classes/${seeded.classroomId}/journal?view=marks`)

  // Grid mounts with the assignment column + 3 student rows.
  const grid = page.getByRole('grid', { name: /marks table/i })
  await expect(grid.getByRole('columnheader', { name: /Quiz 1/ })).toBeVisible({ timeout: 15_000 })
  for (const name of seeded.studentNames) {
    await expect(grid.getByText(name, { exact: true })).toBeVisible()
  }
  await expect(grid).toBeVisible()

  // Select the top-left score cell deterministically via click/mousedown.
  const firstCell = grid.getByRole('gridcell', { name: new RegExp(seeded.studentNames[0]) })
  await firstCell.click()

  const pasted = ['90', '85', '78']
  const bulkResp = page.waitForResponse(
    (r) => /\/grades\/bulk$/.test(r.url()) && r.request().method() === 'POST',
  )
  await grid.evaluate((el, text) => {
    const dt = new DataTransfer()
    dt.setData('text/plain', text)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  }, pasted.join('\n'))
  await bulkResp

  // The three scores become visible in the grid.
  for (const score of pasted) {
    await expect(grid.getByText(score, { exact: true })).toBeVisible({ timeout: 15_000 })
  }

  // Reload so optimistic ids are replaced with persisted grade ids.
  await page.reload()
  const reloadedGrid = page.getByRole('grid', { name: /marks table/i })
  await expect(reloadedGrid.getByRole('columnheader', { name: /Quiz 1/ })).toBeVisible({
    timeout: 15_000,
  })
  for (const score of pasted) {
    await expect(reloadedGrid.getByText(score, { exact: true })).toBeVisible({ timeout: 15_000 })
  }

  // --- Edit an existing mark -> ReasonDialog ---
  const firstScoreCell = reloadedGrid.getByRole('gridcell', {
    name: new RegExp(seeded.studentNames[0]),
  })
  await firstScoreCell.dblclick()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('95')
  await page.keyboard.press('Enter')

  const reasonDialog = page.getByRole('dialog')
  await expect(reasonDialog.getByText(/reason for change/i)).toBeVisible({ timeout: 10_000 })
  const saveChangeBtn = reasonDialog.getByRole('button', { name: /save change/i })
  await expect(saveChangeBtn).toBeVisible()

  const patchResp = page.waitForResponse(
    (r) => /\/grades\/.+/.test(r.url()) && r.request().method() === 'PATCH',
  )
  await saveChangeBtn.click()
  await patchResp
  await expect(reasonDialog).not.toBeVisible()
  await expect(reloadedGrid.getByText('95', { exact: true })).toBeVisible({ timeout: 20_000 })
})
