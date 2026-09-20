import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/** WCAG A/AA check for every distinct account-flow composition. */
const BASE = process.env.BASE ?? 'http://localhost:3000'
const [caseFilter, viewportFilter] = process.argv.slice(2)
const browser = await chromium.launch()
let total = 0

const cases = [
  { name: 'login', url: '/login' },
  { name: 'register', url: '/register' },
  { name: 'recovery', url: '/forgot-password' },
  { name: 'reset-invalid', url: '/reset-password' },
  { name: 'reset', url: '/reset-password?email=madina%40maktab.uz&token=demo-token' },
  {
    name: 'phone-code',
    url: '/login',
    prepare: async (page) => {
      await page.route('**/auth/phone/start', (route) =>
        route.fulfill({ status: 201, contentType: 'application/json', body: '{"status":"sent"}' }),
      )
      await page.getByRole('tab', { name: /phone|telefon/i }).click()
      await page.locator('.uy-ac-input').first().fill('901234567')
      await page.locator('form.uy-ac-form button[type="submit"]').click()
      await page.waitForSelector('.uy-ac-otp')
    },
  },
  { name: 'onboarding-welcome', url: '/wizard-preview' },
  {
    name: 'onboarding-about',
    url: '/wizard-preview',
    prepare: async (page) => {
      await page.getByRole('button', { name: /begin|boshladik|начн/i }).click()
    },
  },
].filter((item) => !caseFilter || item.name === caseFilter)

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
].filter((viewport) => !viewportFilter || viewport.name === viewportFilter)) {
  const context = await browser.newContext({
    viewport,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()

  for (const item of cases) {
    await page.goto(BASE + item.url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForTimeout(350)
    if (item.prepare) await item.prepare(page)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .exclude('nextjs-portal')
      .analyze()
    const blocking = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    )
    total += blocking.length
    console.log(
      blocking.length
        ? `✗ ${item.name} [${viewport.name}]: ${blocking.map((v) => v.id).join(', ')}`
        : `✓ ${item.name} [${viewport.name}]`,
    )
    for (const violation of blocking) {
      for (const node of violation.nodes) {
        console.log(`  ${node.target.join(' ')} — ${node.failureSummary ?? violation.help}`)
      }
    }
  }

  await context.close()
}

await browser.close()
console.log(`Total serious/critical: ${total}`)
process.exit(total > 0 ? 1 : 0)
