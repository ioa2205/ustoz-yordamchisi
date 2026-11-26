import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const BASE = process.env.BASE ?? 'http://localhost:3005'
const navigationTimeout = Number(process.env.NAV_TIMEOUT ?? 90000)
const routes = (process.env.ROUTES ?? '/preview-desk/kit')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const themes = (process.env.THEMES ?? 'light,dark')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

async function ready(page, url, wantDark) {
  let lastErr
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: navigationTimeout })
      if (!response?.ok()) throw new Error(`HTTP ${response?.status() ?? 'unavailable'}`)
      lastErr = undefined
      break
    } catch (err) {
      lastErr = err
    }
  }
  if (lastErr) throw lastErr

  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  const preview = new URL(url)
  const state = preview.searchParams.get('state')
  if (preview.pathname === '/preview-desk/week' && [null, 'week', 'setup', 'slot'].includes(state)) {
    await page.locator('.yd-week-grid-inner').waitFor({ timeout: navigationTimeout })
  }
  const hub = preview.pathname === '/preview-desk/shell' && ['hub', 'create'].includes(state)
  if (hub) {
    await page.locator('.yd-hub[role="dialog"]').waitFor({ timeout: navigationTimeout })
  } else if (preview.pathname === '/preview-desk/shell' && state === 'account') {
    await page.locator('[role="menu"]').waitFor({ timeout: navigationTimeout })
  } else if (preview.pathname === '/preview-desk/shell' && state === 'notifications') {
    await page.locator('.yd-notices').waitFor({ timeout: navigationTimeout })
  } else if ((await page.locator('[aria-expanded="true"][aria-haspopup="dialog"]').count()) > 0) {
    await page.waitForSelector('[role="dialog"]', { timeout: 10000 }).catch(() => {})
  }
  await page.waitForFunction(() => document.body && document.body.innerText.length > 40, null, {
    timeout: 15000,
  })
  await page
    .waitForFunction(
      (dark) => document.documentElement.classList.contains('dark') === dark,
      wantDark,
      { timeout: 8000 },
    )
    .catch(() => {})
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
let errors = 0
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
      errors++
      summary.push(`! ${route} [${theme}] — ${String(err?.message ?? err).split('\n')[0]}`)
    }
  }

  await context.close()
}

await browser.close()
console.log('\n===== Desk axe audit =====')
console.log(summary.join('\n'))
console.log(`\nTotal serious/critical violations: ${totalBlocking}, errors: ${errors}`)
process.exit(totalBlocking > 0 || errors > 0 ? 1 : 0)
