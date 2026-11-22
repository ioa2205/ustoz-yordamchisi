import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

/**
 * Landing-page review shots. Scrolls the real home route one viewport at a time
 * (so scroll-driven motion settles the way a visitor sees it) and saves each
 * frame, plus a full-page capture.
 *
 *   BASE=http://localhost:3005 OUT=screenshots/landing node scripts/shot-landing.mjs
 *   env: WIDTHS=1440,390  LOCALE=uz|ru|en  THEME=light|dark  PATHNAME=/
 */
const BASE = process.env.BASE ?? 'http://localhost:3005'
const OUT = process.env.OUT ?? 'screenshots/landing'
const PATHNAME = process.env.PATHNAME ?? '/'
const LOCALE = process.env.LOCALE ?? 'en'
const THEME = process.env.THEME ?? 'light'
const widths = (process.env.WIDTHS ?? '1440,390').split(',').map(Number)
const FRAMES = Number(process.env.FRAMES ?? 12)
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'chrome' })
for (const width of widths) {
  const height = width < 600 ? 844 : 900
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: THEME,
    locale: LOCALE,
  })
  await ctx.addCookies([
    { name: 'NEXT_LOCALE', value: LOCALE, url: BASE },
    { name: 'locale', value: LOCALE, url: BASE },
  ])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()))
  await page.goto(BASE + PATHNAME, { waitUntil: 'networkidle', timeout: 120000 })
  await page.waitForTimeout(2200)
  const total = await page.evaluate(() => document.documentElement.scrollHeight)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  console.log(`w=${width} height=${total} overflowX=${overflow}`)
  const tag = width < 600 ? 'm' : 'd'
  let i = 0
  for (let y = 0; y < total && i < FRAMES; y += Math.round(height * 0.9), i++) {
    await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: 'instant' }), y)
    await page.waitForTimeout(Number(process.env.WAIT ?? 2600))
    await page.screenshot({ path: `${OUT}/${tag}-${String(i).padStart(2, '0')}.png` })
  }
  if (process.env.FULL) {
    await page.screenshot({ path: `${OUT}/${tag}-full.png`, fullPage: true })
  }
  await ctx.close()
}
await browser.close()
