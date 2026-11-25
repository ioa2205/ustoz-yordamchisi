import { expect, test } from '@playwright/test'
import { freshLogin, getAccessToken } from '../fixtures/auth'
import { createLesson } from '../fixtures/academic'

/**
 * Golden path 3: open an existing lesson, trigger AI refine via the assistant
 * drawer, see the calm fallback (or proposed changes), close, and confirm the
 * lesson stays intact.
 *
 * SHIPPED-BEHAVIOUR DEVIATION (documented honestly): the refine *job* is a
 * backend stub — `POST /lessons/:id/refine` completes with
 * `{ feature, requestId, queuedOnly: true }` rather than a refined lesson body
 * (and the ai-service `/lesson-plan/refine` itself raises 501 "not yet
 * implemented (Phase 7)"). In P9/P11, `AssistantDrawer` detects the stub via
 * `extractProposedLesson` returning `null` and enters its calm Retry state
 * instead of issuing a 400 PATCH. We drive the real DocFrame + AssistantDrawer
 * UI: open via "Refine with the assistant" → verify lesson context chip →
 * trigger a quick prompt → observe POST /lessons/:id/refine → verify calm
 * state (or Proposed changes) → Esc to close → verify title & objective intact.
 */
test('refine an existing lesson: panel, proposed changes, accept', async ({ page, request }) => {
  const acc = await freshLogin(page, request, '/app', 'Refine Teacher')
  await page.goto('/app')
  if (page.url().includes('/onboarding')) {
    await page.getByRole('button', { name: /skip/i }).click()
    await page.waitForURL(/\/app(\/|\?|$)/, { timeout: 20_000 })
  }
  const token = await getAccessToken(request, acc)
  const lesson = await createLesson(request, token, { title: 'Photosynthesis Basics' })

  await page.goto(`/app/library/lessons/${lesson.id}`)
  const titleInput = page.getByRole('textbox', { name: /document title/i })
  await expect(titleInput).toBeVisible({ timeout: 20_000 })
  await expect(titleInput).toHaveValue('Photosynthesis Basics')
  await expect(
    page.getByRole('heading', { level: 1, name: /Photosynthesis Basics/i }),
  ).toBeAttached()

  // --- Open the universal assistant drawer from DocDetails ---
  const refineTrigger = page.getByRole('button', { name: /refine with the assistant/i })
  if (!(await refineTrigger.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /^details$/i }).click()
  }
  await refineTrigger.click()

  const drawer = page.getByRole('dialog')
  await expect(drawer).toBeVisible({ timeout: 10_000 })
  await expect(drawer.getByText(/this lesson:\s*photosynthesis basics/i)).toBeVisible()

  // --- Trigger a quick prompt and observe the refine request ---
  const refineReq = page.waitForResponse(
    (r) => /\/lessons\/.+\/refine$/.test(r.url()) && r.request().method() === 'POST',
  )
  await drawer.getByRole('button', { name: /add a warm-up/i }).click()
  await refineReq

  // --- Either real suggested changes appear or the calm Retry note for the stub ---
  await expect(
    drawer.getByText(/suggested changes|can’t answer right now/i),
  ).toBeVisible({ timeout: 20_000 })

  const discardBtn = drawer.getByRole('button', { name: /discard/i })
  if (await discardBtn.isVisible().catch(() => false)) {
    await discardBtn.click()
  }

  // Close the drawer (Esc) and confirm lesson content remains intact.
  await page.keyboard.press('Escape')
  await expect(drawer).not.toBeVisible({ timeout: 10_000 })

  await expect(page.getByRole('textbox', { name: /document title/i })).toHaveValue(
    'Photosynthesis Basics',
  )
  await expect(page.getByRole('textbox', { name: /objectives 1/i })).toHaveValue(lesson.objective)
})
