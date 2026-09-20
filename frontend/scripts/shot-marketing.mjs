import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

/**
 * Marketing-site redesign verification screenshots. The marketing pages are
 * public (no auth / no mock data), so this shoots the REAL routes directly:
 * home + the four sub-pages, at desktop + 390px in light & dark, with motion
 * reduced. Also sweeps 360/390/414/768 for horizontal overflow and reports
 * offenders. Mirrors scripts/shot-phase11.mjs.
 *
 *   pnpm dev        # in one terminal
 *   node scripts/shot-marketing.mjs
 */
const BASE = process.env.BASE ?? 'http://localhost:3000'
const OUT = 'screenshots/marketing'
mkdirSync(OUT, { recursive: true })

const flows = [
  { name: 'home', url: '/' },
  { name: 'product', url: '/product' },
  { name: 'for-schools', url: '/for-schools' },
  { name: 'pricing', url: '/pricing' },
  { name: 'about', url: '/about' },
  { name: 'contact', url: '/contact' },
  { name: 'privacy', url: '/privacy' },
  { name: 'terms', url: '/terms' },
]
const themes = (process.env.THEMES ?? 'light').split(',')
const sizes = [
  { tag: 'desktop', width: 1440, height: 1000 },
  { tag: 'mobile', width: 390, height: 844 },
]
const overflowWidths = [360, 390, 414, 768]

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
  await page
    .waitForFunction(() => document.body && document.body.innerText.length > 80, null, {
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
  // Force any scroll-reveal that left an inline opacity:0 to resolve, so a
  // full-page shot isn't half-blank (mirrors the phase11 harness).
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
const overflow = []

for (const theme of themes) {
  for (const size of sizes) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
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
    for (const f of flows) {
      const file = `${OUT}/${f.name}-${size.tag}-${theme}.png`
      try {
        await ready(page, `${BASE}${f.url}`, theme === 'dark')
        await page.mouse.move(0, 0)
        await page.screenshot({ path: file, fullPage: true, timeout: 20000 })
        count++
        console.log('shot', file)
      } catch (err) {
        console.log('FAILED', file, String(err?.message ?? err).split('\n')[0])
      }
    }
    await context.close()
  }
}

const ctx = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'light' })
const page = await ctx.newPage()
for (const w of overflowWidths) {
  await page.setViewportSize({ width: w, height: 900 })
  for (const f of flows) {
    try {
      await ready(page, `${BASE}${f.url}`, false)
      const res = await page.evaluate((vw) => {
        const de = document.documentElement
        const scrollW = Math.max(de.scrollWidth, document.body.scrollWidth)
        const offenders = []
        if (scrollW > vw + 1) {
          document.querySelectorAll('*').forEach((el) => {
            const r = el.getBoundingClientRect()
            if (r.right > vw + 1 && r.width > 8 && r.left >= 0) {
              offenders.push(
                `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} right=${Math.round(r.right)}`,
              )
            }
          })
        }
        return { scrollW, vw, offenders: offenders.slice(0, 5) }
      }, w)
      if (res.scrollW > w + 1) {
        overflow.push(`OVERFLOW ${f.name} @${w}px scrollW=${res.scrollW}\n    ${res.offenders.join('\n    ')}`)
      }
    } catch (err) {
      overflow.push(`! ${f.name} @${w}px — ${String(err?.message ?? err).split('\n')[0]}`)
    }
  }
}
await ctx.close()
await browser.close()

console.log(`\ndone: ${count} screenshots`)
console.log('\n===== Horizontal overflow sweep (360/390/414/768) =====')
console.log(overflow.length ? overflow.join('\n') : 'No horizontal overflow detected ✓')
