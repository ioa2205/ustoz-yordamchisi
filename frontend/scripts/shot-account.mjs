import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

/**
 * Screenshot harness for the account flow: the four auth screens plus every
 * onboarding step, at desktop and 390px, in both themes. Steps are reached by
 * clicking through the real wizard, so what is captured is what a teacher gets.
 *
 * Run against a dev server: BASE=http://localhost:3005 node scripts/shot-account.mjs
 */
const BASE = process.env.BASE ?? 'http://localhost:3005'
const OUT = 'screenshots/account'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()

async function shoot(name, { width, height, dark }, run) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    colorScheme: dark ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  if (dark) {
    await ctx.addCookies([
      { name: 'app-theme', value: 'dark', url: BASE },
    ])
  }
  // The React Query devtools bubble is a dev-only overlay that sits over the
  // bottom corner and swallows clicks meant for the wizard's own buttons.
  await page.addInitScript(() => {
    const style = document.createElement('style')
    style.textContent = '.tsqd-parent-container,nextjs-portal{display:none !important}'
    document.addEventListener('DOMContentLoaded', () => document.head.append(style))
  })
  await run(page)
  await ctx.close()
  console.log('shot', name)
}

const desktop = { width: 1440, height: 900, dark: false }
const desktopDark = { width: 1440, height: 900, dark: true }
const phone = { width: 390, height: 844, dark: false }

const AUTH = [
  ['login', '/login'],
  ['register', '/register'],
  ['forgot', '/forgot-password'],
  ['reset-invalid', '/reset-password'],
  ['reset', '/reset-password?email=madina%40maktab.uz&token=demo-token'],
]

for (const [name, url] of AUTH) {
  for (const [suffix, viewport] of [
    ['desktop', desktop],
    ['dark', desktopDark],
    ['mobile', phone],
  ]) {
    await shoot(`${name}-${suffix}`, viewport, async (page) => {
      await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 120000 })
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${OUT}/${name}-${suffix}.png`, fullPage: true })
    })
  }
}

// The phone method: the number screen, then the code screen it hands off to.
// `phoneStart` needs the API, so the code step is reached by stubbing that one
// call — the point is the layout, not the SMS.
await shoot('phone-steps', desktop, async (page) => {
  await page.route('**/auth/phone/start', (route) =>
    route.fulfill({ status: 201, contentType: 'application/json', body: '{"status":"sent"}' }),
  )
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 120000 })
  await page.waitForTimeout(2500)
  await page.getByRole('tab', { name: /phone|telefon/i }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/phone-number-desktop.png`, fullPage: true })

  await page.locator('.uy-ac-input').first().fill('901234567')
  await page.locator('form.uy-ac-form button[type="submit"]').click()
  await page.waitForTimeout(1200)
  await page.locator('.uy-ac-otp input').first().fill('4')
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${OUT}/phone-code-desktop.png`, fullPage: true })
})

// Onboarding: click forward one step at a time. The introduction is separate
// from the four setup states shown in the progress rail.
for (const [suffix, viewport] of [
  ['desktop', desktop],
  ['dark', desktopDark],
  ['mobile', phone],
]) {
  await shoot(`onboarding-${suffix}`, viewport, async (page) => {
    await page.goto(BASE + '/wizard-preview', { waitUntil: 'domcontentloaded', timeout: 120000 })
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${OUT}/ob-0-welcome-${suffix}.png`, fullPage: true })

    await page.getByRole('button', { name: /begin|boshladik|начн/i }).click()
    await page.waitForTimeout(500)
    // Subject and experience are one "About you" decision screen.
    await page.locator('.uy-ob-choice').first().click()
    await page.locator('.uy-ob-option').nth(2).click()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${OUT}/ob-1-about-${suffix}.png`, fullPage: true })

    const next = () => page.locator('.uy-ob-nav .uy-btn').click()
    await next()
    await page.waitForTimeout(450)
    await page.locator('.uy-ac-input').first().fill('Toshkent shahar, 110-maktab')
    await page.screenshot({ path: `${OUT}/ob-2-school-${suffix}.png`, fullPage: true })

    await next()
    await page.waitForTimeout(450)
    await page.screenshot({ path: `${OUT}/ob-3-look-${suffix}.png`, fullPage: true })

    await next()
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/ob-4-done-${suffix}.png`, fullPage: true })
  })
}

await browser.close()
