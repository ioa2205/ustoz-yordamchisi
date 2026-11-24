import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const BASE = process.env.BASE ?? 'http://localhost:3005'
const OUT = process.env.OUT ?? path.join(os.tmpdir(), 'desk-shots')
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
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
      lastErr = undefined
      break
    } catch (err) {
      lastErr = err
    }
  }
  if (lastErr) throw lastErr

  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  if ((await page.locator('[aria-expanded="true"][aria-haspopup="dialog"]').count()) > 0) {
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
  await page.waitForTimeout(450)
}

const browser = await chromium.launch()
let count = 0
let failures = 0

for (const theme of themes) {
  for (const width of widths) {
    const height = width >= 1024 ? 1000 : 844
    const context = await browser.newContext({
      viewport: { width, height },
      colorScheme: theme,
      deviceScaleFactor: 2,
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
      const file = path.join(OUT, `${routeSlug(route)}-${width}-${theme}.png`)
      try {
        await ready(page, `${BASE}${route}`, theme === 'dark')
        await page.mouse.move(0, 0)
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

    await context.close()
  }
}

await browser.close()
console.log(`\nDone: ${count} screenshot(s) written to ${OUT}`)
if (failures > 0) process.exit(1)
