import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const OUT = 'screenshots/phase7'
mkdirSync(OUT, { recursive: true })

const views = [
  { view: 'profile', name: 'profile' },
  { view: 'gradebook', name: 'cross-gradebook' },
  { view: 'interventions', name: 'interventions' },
]
const themes = ['light', 'dark']
const sizes = [
  { tag: 'desktop', width: 1440, height: 960 },
  // Tall viewport so the whole mobile surface is captured in one shot
  // (fullPage capture misbehaves with the min-h-screen dev wrapper).
  { tag: 'mobile', width: 390, height: 1500 },
]

const browser = await chromium.launch()
let count = 0
for (const theme of themes) {
  for (const size of sizes) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      colorScheme: theme,
      deviceScaleFactor: 2,
      // Render the orchestrated Reveal/Stagger entrances at their settled
      // (visible) end-state so captures are deterministic, not mid-spring.
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    for (const v of views) {
      const url = `${BASE}/preview-students?view=${v.view}`
      await page.goto(url, { waitUntil: 'networkidle' })
      // Let the Stagger/Reveal springs settle and fonts load.
      await page.waitForTimeout(900)
      const file = `${OUT}/${v.name}-${size.tag}-${theme}.png`
      await page.screenshot({ path: file })
      count++
      console.log('shot', file)
    }
    await context.close()
  }
}
await browser.close()
console.log(`done: ${count} screenshots`)
