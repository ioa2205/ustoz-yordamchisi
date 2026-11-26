import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const BASE = process.env.BASE ?? 'http://localhost:3005'
const OUT = process.env.OUT ?? path.join(os.tmpdir(), 'desk-shots')
const navigationTimeout = Number(process.env.NAV_TIMEOUT ?? 90000)
const deviceScaleFactor = Number(process.env.DPR ?? 2)
const routes = (process.env.ROUTES ?? '/preview-desk/kit')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const widths = (process.env.WIDTHS ?? '1440,390')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n) && n > 0)
const themes = (process.env.THEMES ?? 'light,dark')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

mkdirSync(OUT, { recursive: true })

function routeSlug(route) {
  return route
    .replace(/^\//, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'root'
}

async function ready(page, url, wantDark) {
  let lastErr
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: navigationTimeout })
      if (!response?.ok()) throw new Error(`HTTP ${response?.status() ?? 'unavailable'}`)
      lastErr = undefined
      break
    } catch (err) {
      lastErr = err
    }
  }
  if (lastErr) throw lastErr

  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  const preview = new URL(url)
  const state = preview.searchParams.get('state')
  if (preview.pathname === '/preview-desk/week' && [null, 'week', 'setup', 'slot'].includes(state)) {
    await page.locator('.yd-week-grid-inner').waitFor({ timeout: navigationTimeout })
  }
  const hub = preview.pathname === '/preview-desk/shell' && ['hub', 'create'].includes(state)
  if (hub) {
    await page.locator('.yd-hub[role="dialog"]').waitFor({ timeout: navigationTimeout })
  } else if (preview.pathname === '/preview-desk/shell' && state === 'account') {
    await page.locator('[role="menu"]').waitFor({ timeout: navigationTimeout })
  } else if (preview.pathname === '/preview-desk/shell' && state === 'notifications') {
    await page.locator('.yd-notices').waitFor({ timeout: navigationTimeout })
  } else if ((await page.locator('[aria-expanded="true"][aria-haspopup="dialog"]').count()) > 0) {
    await page.waitForSelector('[role="dialog"]', { timeout: 10000 }).catch(() => {})
  }
  await page
    .waitForFunction(() => document.body && document.body.innerText.length > 40, null, {
      timeout: 15000,
    })
    .catch(() => {})
  await page
    .waitForFunction(
      (dark) => document.documentElement.classList.contains('dark') === dark,
      wantDark,
      { timeout: 8000 },
    )
    .catch(() => {})
  await page.evaluate(() => {
    document.querySelectorAll('[style]').forEach((el) => {
      const s = el.style
      if (s.opacity !== '' && Number(s.opacity) < 1) s.opacity = '1'
    })
  })
  await page.evaluate(() => document.fonts.ready)
}

const browser = await chromium.launch()
let count = 0
let failures = 0
const viewportFor = (width) => ({ width, height: width >= 1024 ? 1000 : 844 })

for (const theme of themes) {
  const context = await browser.newContext({
    viewport: viewportFor(widths[0] ?? 1440),
    colorScheme: theme,
    deviceScaleFactor,
    reducedMotion: 'reduce',
  })
  await context.addInitScript((t) => {
    try {
      window.localStorage.setItem(
        'ustoz-ui',
        JSON.stringify({ state: { theme: t, accent: 'blue', sidebarCollapsed: false }, version: 0 }),
      )
    } catch {}
  }, theme)
  const page = await context.newPage()

  for (const route of routes) {
    try {
      await page.setViewportSize(viewportFor(widths[0] ?? 1440))
      await ready(page, `${BASE}${route}`, theme === 'dark')
    } catch (err) {
      failures++
      console.error(`FAILED ${route} [${theme}]: ${String(err?.message ?? err).split('\n')[0]}`)
      continue
    }

    for (const width of widths) {
      const file = path.join(OUT, `${routeSlug(route)}-${width}-${theme}.png`)
      try {
        await page.setViewportSize(viewportFor(width))
        await page.mouse.move(0, 0)
        await page.evaluate(() => new Promise((resolve) => {
          window.scrollTo(0, 0)
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        }))
        const overflowX = await page.evaluate(() => {
          const de = document.documentElement
          return Math.max(0, Math.max(de.scrollWidth, document.body.scrollWidth) - window.innerWidth)
        })
        await page.screenshot({ path: file, fullPage: true, timeout: 25000 })
        count++
        console.log(`shot ${file} overflowX=${overflowX}`)
      } catch (err) {
        failures++
        console.error(`FAILED ${file}: ${String(err?.message ?? err).split('\n')[0]}`)
      }
    }
  }
  await context.close()
}

await browser.close()
console.log(`\nDone: ${count} screenshot(s) written to ${OUT}`)
if (failures > 0) process.exit(1)
