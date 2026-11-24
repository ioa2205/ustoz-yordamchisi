import { chromium } from '@playwright/test'

const BASE = process.env.BASE ?? 'http://localhost:3000'
const route = process.env.ROUTE ?? '/preview-classroom'
const widths = [360, 390, 414, 768]

const browser = await chromium.launch()
const ctx = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'light' })
const page = await ctx.newPage()
for (const w of widths) {
  await page.setViewportSize({ width: w, height: 900 })
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  if ((await page.locator('[aria-expanded="true"][aria-haspopup="dialog"]').count()) > 0) {
    await page.waitForSelector('[role="dialog"]', { timeout: 10000 }).catch(() => {})
  }
  await page.waitForTimeout(700)
  const r = await page.evaluate((vw) => {
    const de = document.documentElement
    const scrollW = Math.max(de.scrollWidth, document.body.scrollWidth)
    const offenders = []
    if (scrollW > vw + 1) {
      document.querySelectorAll('*').forEach((el) => {
        const b = el.getBoundingClientRect()
        if (b.right > vw + 1 && b.width > 8 && b.left >= 0) {
          offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} right=${Math.round(b.right)}`)
        }
      })
    }
    return { scrollW, vw, offenders: offenders.slice(0, 6) }
  }, w)
  console.log(`${route} @${w}px: scrollW=${r.scrollW} ${r.scrollW > w + 1 ? 'OVERFLOW\n    ' + r.offenders.join('\n    ') : 'OK ✓'}`)
}
await ctx.close()
await browser.close()
