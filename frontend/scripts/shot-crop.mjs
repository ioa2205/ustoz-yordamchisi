import { chromium } from '@playwright/test'
const BASE = process.env.BASE ?? 'http://localhost:3005'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
const p = await ctx.newPage()
await p.goto(BASE + (process.env.URL ?? '/'), { waitUntil: 'load', timeout: 120000 })
await p.waitForTimeout(1000)
await p.evaluate(() => document.querySelectorAll('.uy-reveal').forEach((n) => n.setAttribute('data-shown', 'true')))
await p.waitForTimeout(300)
const sel = process.env.SEL ?? '.uy-mock'
const el = await p.locator(sel).first()
await el.screenshot({ path: `screenshots/audit/${process.env.NAME ?? 'crop'}.png` })
console.log('box', await el.boundingBox())
await b.close()
