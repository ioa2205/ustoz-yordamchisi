import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * Fast targeted re-verification of the routes that had axe findings in the
 * Phase 11 full sweep (settings / admin / shell), both themes. Logs per-route
 * (incremental) so progress is visible. Routes are already warm.
 */
const BASE = process.env.BASE ?? 'http://localhost:3000'
const routes = ['/preview-settings', '/preview-admin', '/shell', '/wizard-preview', '/preview-dashboard']
const themes = ['light', 'dark']

async function ready(page, url, wantDark) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page
    .waitForFunction(() => document.body && document.body.innerText.length > 150, null, { timeout: 12000 })
    .catch(() => {})
  await page
    .waitForFunction((d) => document.documentElement.classList.contains('dark') === d, wantDark, {
      timeout: 8000,
    })
    .catch(() => {})
  await page.evaluate(() => {
    document.querySelectorAll('[style]').forEach((el) => {
      if (el.style.opacity !== '' && Number(el.style.opacity) < 1) el.style.opacity = '1'
    })
  })
  await page.waitForTimeout(350)
}

const browser = await chromium.launch()
let total = 0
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
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      total += blocking.length
      if (blocking.length) {
        console.log(
          `✗ ${route} [${theme}]: ` +
            blocking
              .map((v) => `${v.id}×${v.nodes.length} [${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}]`)
              .join('; '),
        )
      } else {
        console.log(`✓ ${route} [${theme}]`)
      }
    } catch (err) {
      console.log(`! ${route} [${theme}] — ${String(err?.message ?? err).split('\n')[0]}`)
    }
  }
  await context.close()
}
await browser.close()
console.log(`Total serious/critical: ${total}`)
