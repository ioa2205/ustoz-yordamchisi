import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const OUT = 'screenshots/phase10'
mkdirSync(OUT, { recursive: true })

// Per-view sentinel text proving the seeded admin page actually painted.
const views = [
  { view: 'ai', name: 'ai', expect: 'lesson_generate' },
  { view: 'content', name: 'content', expect: 'Nothing to moderate' },
  { view: 'queues', name: 'ops-queues', expect: 'lesson-generate' },
  { view: 'db', name: 'ops-db', expect: 'LessonPlan' },
  { view: 'cache', name: 'ops-cache', expect: '412 MB' },
  { view: 'gdpr', name: 'gdpr', expect: 'u_3a6c8d77' },
]
const themes = (process.env.THEMES ?? 'light,dark').split(',')
const sizes = [
  { tag: 'desktop', width: 1440, height: 1000 },
  { tag: 'mobile', width: 390, height: 844 },
]

async function waitForContent(page, url, expect, wantDark) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      // `domcontentloaded` not `networkidle`: the dev HMR/socket keeps the
      // network perpetually "active", so networkidle can hang for 30s.
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await page.waitForFunction(
        (txt) => document.body.innerText.includes(txt),
        expect,
        { timeout: 8000 },
      )
      await page.waitForFunction(
        (dark) => document.documentElement.classList.contains('dark') === dark,
        wantDark,
        { timeout: 6000 },
      )
      await page.waitForTimeout(500)
      // Force any framer Reveal nodes stuck at initial opacity:0 to resolve.
      // NOTE: do NOT touch `transform` here — the users table is virtualized and
      // positions each row with `transform: translateY(...)`; clobbering it would
      // stack every row at y=0.
      await page.evaluate(() => {
        document.querySelectorAll('[style]').forEach((el) => {
          const s = el.style
          if (s.opacity !== '' && Number(s.opacity) < 1) s.opacity = '1'
        })
        // Nudge the virtualizer to (re)measure its scroll element.
        window.dispatchEvent(new Event('resize'))
      })
      await page.waitForTimeout(350)
      return true
    } catch {
      // benign dev inline-script stall — reload and retry
    }
  }
  return false
}

const browser = await chromium.launch()
let count = 0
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
    for (const v of views) {
      const url = `${BASE}/preview-admin?view=${v.view}`
      const file = `${OUT}/${v.name}-${size.tag}-${theme}.png`
      try {
        const ok = await waitForContent(page, url, v.expect, theme === 'dark')
        await page.mouse.move(0, 0)
        await page.screenshot({ path: file, fullPage: true, timeout: 20000 })
        count++
        console.log(ok ? 'shot' : 'shot (NO SENTINEL)', file)
      } catch (err) {
        // One slow/hung page must not abort the whole run.
        console.log('FAILED', file, String(err?.message ?? err).split('\n')[0])
      }
    }
    await context.close()
  }
}
await browser.close()
console.log(`done: ${count} screenshots`)
