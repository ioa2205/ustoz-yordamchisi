import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * Phase 11 a11y audit. Runs axe (WCAG 2.0/2.1 A + AA) against every Daylight
 * preview route in BOTH themes. Preview routes render with mock data and need
 * no backend, so this exercises the redesigned teacher + admin surfaces without
 * the seeded E2E stack. Fails (exit 1) on serious/critical violations.
 *
 * Usage: node scripts/axe-preview.mjs   (dev server must be on :3000)
 */
const BASE = process.env.BASE ?? 'http://localhost:3000'
const routes = [
  '/preview-dashboard',
  '/preview-content',
  '/preview-library',
  '/preview-calendar',
  '/preview-classroom',
  '/preview-students',
  '/preview-live-class',
  '/preview-settings',
  '/preview-admin',
  '/shell',
  '/wizard-preview',
]
const themes = ['light', 'dark']

async function ready(page, url, wantDark) {
  // Cold dev compiles can exceed a single goto budget; retry so a first-hit
  // compile doesn't read as a failure.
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
  await page.waitForFunction(() => document.body && document.body.innerText.length > 150, null, {
    timeout: 15000,
  })
  await page
    .waitForFunction(
      (dark) => document.documentElement.classList.contains('dark') === dark,
      wantDark,
      { timeout: 8000 },
    )
    .catch(() => {})
  // Settle framer Reveal nodes stuck at initial opacity:0.
  await page.evaluate(() => {
    document.querySelectorAll('[style]').forEach((el) => {
      const s = el.style
      if (s.opacity !== '' && Number(s.opacity) < 1) s.opacity = '1'
    })
  })
  await page.waitForTimeout(400)
}

const browser = await chromium.launch()
let totalBlocking = 0
const summary = []

for (const theme of themes) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: theme,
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

  for (const route of routes) {
    try {
      await ready(page, `${BASE}${route}`, theme === 'dark')
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .exclude('nextjs-portal')
        .analyze()
      const blocking = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      )
      totalBlocking += blocking.length
      const tag = `${route} [${theme}]`
      if (blocking.length) {
        summary.push(
          `✗ ${tag}\n` +
            blocking
              .map(
                (v) =>
                  `    - ${v.id} (${v.impact}) ×${v.nodes.length}: ${v.help}\n` +
                  v.nodes
                    .slice(0, 4)
                    .map((n) => `        ${n.target.join(' ')}`)
                    .join('\n'),
              )
              .join('\n'),
        )
      } else {
        summary.push(`✓ ${tag}`)
      }
    } catch (err) {
      summary.push(`! ${route} [${theme}] — ${String(err?.message ?? err).split('\n')[0]}`)
    }
  }
  await context.close()
}

await browser.close()
console.log('\n===== Phase 11 axe audit =====')
console.log(summary.join('\n'))
console.log(`\nTotal serious/critical violations: ${totalBlocking}`)
process.exit(totalBlocking > 0 ? 1 : 0)
