import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const OUT = 'screenshots/phase8'
mkdirSync(OUT, { recursive: true })

// Per-phase sentinel text that proves the seeded live mode actually painted
// (the dev server occasionally throws a benign inline-script parse error that
// stalls hydration on the first paint; a reload clears it).
const views = [
  { phase: 'ready', name: 'ready', expect: 'Ready when you are' },
  { phase: 'recording', name: 'recording', expect: 'Recording' },
  { phase: 'complete', name: 'summary', expect: 'Session complete' },
  { phase: 'consent', name: 'consent', expect: 'Record this class' },
]
const themes = ['light', 'dark']
const sizes = [
  { tag: 'desktop', width: 1440, height: 900 },
  { tag: 'mobile', width: 390, height: 844 },
]

async function waitForContent(page, url, expect) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.goto(url, { waitUntil: 'networkidle' })
    try {
      await page.waitForFunction(
        (txt) => document.body.innerText.includes(txt),
        expect,
        { timeout: 6000 },
      )
      await page.waitForTimeout(700) // let springs/fonts settle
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
    const page = await context.newPage()
    for (const v of views) {
      const url = `${BASE}/preview-live-class?phase=${v.phase}`
      const ok = await waitForContent(page, url, v.expect)
      await page.mouse.move(0, 0) // park the cursor off-canvas
      const file = `${OUT}/${v.name}-${size.tag}-${theme}.png`
      await page.screenshot({ path: file })
      count++
      console.log(ok ? 'shot' : 'shot (NO SENTINEL)', file)
    }
    await context.close()
  }
}
await browser.close()
console.log(`done: ${count} screenshots`)
