// Renders every slide of the pitch deck at 1280x720 and reports vertical overflow.
// Usage: node shot-deck.mjs <baseUrl> <slideCount> <outDir>
import { chromium } from 'playwright'
import fs from 'node:fs'

const base = process.argv[2]
const count = Number(process.argv[3])
const outDir = process.argv[4]

fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 })

const report = []

for (let i = 1; i <= count; i++) {
  await page.goto(`${base}/presentation.html#/${i - 1}`, { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    await Promise.all(Array.from(document.fonts).map((f) => f.load()))
    await document.fonts.ready
  })
  await page.waitForTimeout(350)

  // Measure the visible slide: does its content column exceed the slide box?
  const metrics = await page.evaluate(() => {
    const sec = document.querySelector('.reveal .slides section.present')
    if (!sec) return null
    const id = sec.id
    const overflowY = sec.scrollHeight - sec.clientHeight
    // Find any descendant whose bottom edge escapes the section's padding box.
    const secRect = sec.getBoundingClientRect()
    let worst = 0
    let worstEl = ''
    for (const el of sec.querySelectorAll('*')) {
      const r = el.getBoundingClientRect()
      if (r.height === 0) continue
      const spill = r.bottom - secRect.bottom
      if (spill > worst) {
        worst = spill
        worstEl = `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}`
      }
    }
    return { id, overflowY, worst: Math.round(worst), worstEl }
  })

  report.push({ slide: i, ...metrics })
  await page.screenshot({ path: `${outDir}/slide-${String(i).padStart(2, '0')}.png` })
}

await browser.close()
console.log(JSON.stringify(report, null, 2))
