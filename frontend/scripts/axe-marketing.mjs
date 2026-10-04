import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

/**
 * Accessibility sweep for all eight public routes in uz/ru/en, WCAG 2.0/2.1
 * A & AA. Reports all violations. Set THEMES=light,dark for both preferences.
 */
const BASE = process.env.BASE ?? 'http://localhost:3000'
const routes = [
  '/',
  '/product',
  '/for-schools',
  '/pricing',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
]
const themes = (process.env.THEMES ?? 'light').split(',')
const locales = (process.env.LOCALES ?? 'uz,ru,en').split(',')
// axe cannot sample the fixed canvas. Check structure with the live sky and
// contrast with the real flat fallback, then review the live sky visually using
// the plan's ink/day and white/dusk rule. Decorative mock sheets are incidental.
const skyModes = process.env.SKY ? [process.env.SKY] : ['canvas', 'fallback']

async function ready(page, url, wantDark) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page
    .waitForFunction(() => document.body && document.body.innerText.length > 150, null, {
      timeout: 12000,
    })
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
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(
    () => ['on', 'off'].includes(document.querySelector('.uyd')?.dataset.sky),
    null,
    { timeout: 20000 },
  )
}

const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
  ],
})
let total = 0
let failures = 0
const reports = []
for (const skyMode of skyModes) {
  for (const locale of locales) {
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
            JSON.stringify({
              state: { theme: t, accent: 'blue', sidebarCollapsed: false },
              version: 0,
            }),
          )
        } catch {}
      }, theme)
      await context.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: BASE }])
      if (skyMode === 'fallback') {
        await context.addInitScript(() => {
          const original = HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return type === 'webgl' ? null : original.call(this, type, ...args)
          }
        })
      }
      const page = await context.newPage()
      for (const route of routes) {
        try {
          await ready(page, `${BASE}${route}`, theme === 'dark')
          let checker = new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .exclude('nextjs-portal')
            .exclude('[aria-hidden="true"]')
          if (skyMode === 'canvas') checker = checker.disableRules(['color-contrast'])
          const results = await checker.analyze()
          reports.push({
            route,
            locale,
            theme,
            skyMode,
            violations: results.violations,
            incomplete: results.incomplete,
          })
          const blocking = results.violations
          total += blocking.length
          if (blocking.length) {
            console.log(
              `✗ ${route} [${theme}, ${locale}, ${skyMode}]: ` +
                blocking
                  .map(
                    (v) =>
                      `${v.id}×${v.nodes.length} [${v.nodes
                        .slice(0, 3)
                        .map((n) => n.target.join(' '))
                        .join(' | ')}]`,
                  )
                  .join('; '),
            )
          } else {
            console.log(`✓ ${route} [${theme}, ${locale}, ${skyMode}]`)
          }
        } catch (err) {
          failures++
          console.log(
            `! ${route} [${theme}, ${locale}] — ${String(err?.message ?? err).split('\n')[0]}`,
          )
        }
      }
      await context.close()
    }
  }
}
await browser.close()
mkdirSync('screenshots/marketing', { recursive: true })
writeFileSync(
  `screenshots/marketing/axe-${process.env.SKY ?? 'all'}.json`,
  JSON.stringify(reports, null, 2),
)
console.log(
  'Canvas contrast requires visual review; fallback contrast checked. Decorative sheets excluded.',
)
console.log(`Total violations: ${total}; failed routes: ${failures}`)
if (total || failures) process.exitCode = 1
