import { chromium } from '@playwright/test'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1200, height: 420 }, deviceScaleFactor: 2 })
await p.goto('file:///C:/Users/acer/AppData/Local/Temp/claude/d--Salom2205-Projects-ML-Projects-ustoz-yordamchisi/41769841-c4a4-4198-a115-b44c78a0bbdd/scratchpad/marks.html')
await p.waitForTimeout(300)
await p.screenshot({ path: 'screenshots/audit/marks.png', fullPage: true })
await b.close()
