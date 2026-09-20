import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:3005'
const OUT = 'screenshots/audit'
mkdirSync(OUT, { recursive: true })
const targets = (process.env.TARGETS ?? 'home:/,features:/features,pricing:/pricing,about:/about,contact:/contact,how:/how-it-works,schools:/for-schools').split(',')
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
const page = await ctx.newPage()
for (const target of targets) {
  const [name, url] = target.split(':')
  await page.goto(BASE + url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(1200)
  await page.evaluate(() => document.querySelectorAll('.uy-reveal').forEach((n) => n.setAttribute('data-shown', 'true')))
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true })
  console.log('shot', name)
}
// header crop
await page.goto(BASE + '/', { waitUntil: 'load' })
await page.waitForTimeout(800)
await page.screenshot({ path: `${OUT}/header.png`, clip: { x: 0, y: 0, width: 1440, height: 90 } })
await browser.close()
