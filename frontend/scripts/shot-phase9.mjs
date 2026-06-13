import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const OUT = 'screenshots/phase9'
mkdirSync(OUT, { recursive: true })

// Per-view sentinel text that proves the seeded settings page actually painted
// (the dev server occasionally throws a benign inline-script parse error that
// stalls hydration on the first paint; a reload clears it). Default locale = en.
// Sentinels avoid uppercased UI strings: Chromium's innerText reflects
// text-transform, so a `uppercase`-styled label won't match its source casing.
const views = [
  { view: 'profile', name: 'profile', expect: 'Your details' },
  { view: 'appearance', name: 'appearance', expect: 'Quadratic equations' },
  { view: 'notifications', name: 'notifications', expect: 'Security alerts' },
  { view: 'security', name: 'security', expect: 'Your account is protected' },
  { view: 'integrations', name: 'integrations', expect: 'Google Calendar' },
  { view: 'google-calendar', name: 'google-calendar', expect: 'Sync now' },
]
const themes = ['light', 'dark']
const sizes = [
  { tag: 'desktop', width: 1440, height: 1000 },
  { tag: 'mobile', width: 390, height: 844 },
]

async function waitForContent(page, url, expect, wantDark) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.goto(url, { waitUntil: 'networkidle' })
    try {
      await page.waitForFunction(
        (txt) => document.body.innerText.includes(txt),
        expect,
        { timeout: 6000 },
      )
      // Dark mode is applied by the client ThemeProvider after hydration, which
      // lags in dev — wait until the <html> class actually matches the theme.
      await page.waitForFunction(
        (dark) => document.documentElement.classList.contains('dark') === dark,
        wantDark,
        { timeout: 6000 },
      )
      await page.waitForTimeout(500) // let springs/fonts settle
      // The masthead/section content mount behind a framer `Reveal`; under the
      // headless hydration race the entrance can occasionally stick at its
      // initial opacity:0. Force any framer inline-opacity nodes to their
      // settled state so we always capture the resolved layout.
      await page.evaluate(() => {
        document.querySelectorAll('[style]').forEach((el) => {
          const s = el.style
          if (s.opacity !== '' && Number(s.opacity) < 1) s.opacity = '1'
          if (s.transform && s.transform !== 'none') s.transform = 'none'
        })
      })
      await page.waitForTimeout(150)
      return true
    } catch {
      // benign inline-script stall — reload and retry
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
    // The app's dark mode is class-based (ThemeProvider reads the persisted
    // ui-store, default 'system'), so emulating prefers-color-scheme isn't
    // enough headless. Seed the store theme explicitly so light/dark is
    // deterministic.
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
      const url = `${BASE}/preview-settings?view=${v.view}`
      const ok = await waitForContent(page, url, v.expect, theme === 'dark')
      await page.mouse.move(0, 0) // park the cursor off-canvas
      const file = `${OUT}/${v.name}-${size.tag}-${theme}.png`
      await page.screenshot({ path: file, fullPage: true })
      count++
      console.log(ok ? 'shot' : 'shot (NO SENTINEL)', file)
    }
    await context.close()
  }
}
await browser.close()
console.log(`done: ${count} screenshots`)
