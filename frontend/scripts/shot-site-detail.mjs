import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

/**
 * Close-up verification shots for the public site: individual components at
 * 1:1 (well, 2x DPR) rather than a full-page thumbnail, plus the interactive
 * states a full-page capture can never show — the mobile drawer, the language
 * menu, a focused field, and a validated form.
 */
const BASE = process.env.BASE ?? 'http://localhost:3005'
const OUT = 'screenshots/site-detail'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()

async function ctx(width, theme = 'light', motion = 'reduce') {
  const c = await browser.newContext({
    viewport: { width, height: 900 },
    colorScheme: theme,
    deviceScaleFactor: 2,
    reducedMotion: motion,
  })
  await c.addInitScript((t) => {
    try {
      window.localStorage.setItem(
        'ustoz-ui',
        JSON.stringify({ state: { theme: t, accent: 'blue', sidebarCollapsed: false }, version: 0 }),
      )
    } catch {}
  }, theme)
  return c
}

async function settle(page) {
  await page
    .waitForFunction(() => !document.querySelector('form') || !document.querySelector('button[type=submit]')?.disabled, null, { timeout: 20000 })
    .catch(() => {})
  await page.waitForTimeout(700)
  await page.evaluate(() => {
    document.querySelectorAll('[data-shown="false"]').forEach((el) => el.setAttribute('data-shown', 'true'))
  })
  await page.waitForTimeout(250)
}

async function shot(page, selector, file) {
  const el = page.locator(selector).first()
  await el.screenshot({ path: `${OUT}/${file}.png` })
  console.log('shot', file)
}

// --- desktop pieces --------------------------------------------------------
for (const theme of ['light', 'dark']) {
  const c = await ctx(1440, theme)
  const page = await c.newPage()
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await shot(page, '.uy-header', `header-${theme}`)
  await shot(page, '.uy-hero .uy-hero-stage', `hero-mock-${theme}`)
  await shot(page, '.uy-flow', `workflow-${theme}`)
  await shot(page, '#classscribe', `scribe-${theme}`)
  await shot(page, '#faq', `faq-${theme}`)
  await page.goto(`${BASE}/pricing`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await shot(page, '.uy-plans', `plans-${theme}`)
  await page.goto(`${BASE}/contact`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await shot(page, 'form', `contact-form-${theme}`)
  await c.close()
}

// --- language menu open ----------------------------------------------------
{
  const c = await ctx(1440, 'light', 'no-preference')
  const page = await c.newPage()
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await page.locator('.uy-lang-btn').click()
  await page.waitForTimeout(400)
  await page.locator('.uy-header').screenshot({ path: `${OUT}/language-menu.png` })
  console.log('shot language-menu')
  await c.close()
}

// --- mobile drawer ---------------------------------------------------------
{
  const c = await ctx(390, 'light', 'no-preference')
  const page = await c.newPage()
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await page.locator('.uy-menu-btn').click()
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/mobile-drawer.png` })
  console.log('shot mobile-drawer')
  await c.close()
}

// --- mobile hero + form validation ----------------------------------------
{
  const c = await ctx(390, 'light')
  const page = await c.newPage()
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await page.screenshot({ path: `${OUT}/mobile-hero.png` })
  console.log('shot mobile-hero')

  await page.goto(`${BASE}/contact`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  await page.locator('button[type="submit"]').click()
  await page.waitForTimeout(500)
  await page.locator('form').screenshot({ path: `${OUT}/contact-invalid.png` })
  console.log('shot contact-invalid')
  await c.close()
}

// --- focus ring visibility -------------------------------------------------
{
  const c = await ctx(1440, 'light')
  const page = await c.newPage()
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await settle(page)
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  await page.locator('.uy-header').screenshot({ path: `${OUT}/focus-header.png` })
  console.log('shot focus-header')
  await c.close()
}

await browser.close()
console.log('done')
