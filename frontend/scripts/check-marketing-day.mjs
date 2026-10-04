import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

// Runtime checks complement the unit tests and the all-route axe/overflow sweeps.
// Contact responses are intercepted: this script never sends a real message.
const BASE = process.env.BASE ?? 'http://localhost:3000'
const OUT = 'screenshots/marketing/day'
mkdirSync(OUT, { recursive: true })
const en = JSON.parse(readFileSync('messages/en/site.json', 'utf8'))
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
const counts = [6, 8, 7, 5, 6, 3, 1, 1]
const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
  ],
})
const runtimeErrors = []

async function context(options = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
    ...options,
  })
  await ctx.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: BASE }])
  return ctx
}
async function ready(page, route, sky = 'on') {
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.evaluate(() => document.fonts.ready)
  if (sky)
    await page.waitForFunction(
      (value) => document.querySelector('.uyd')?.dataset.sky === value,
      sky,
      { timeout: 20000 },
    )
}
function watch(page) {
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
}

// Full-page images cannot show a fixed canvas at every scroll position. These
// viewport captures record each stop at its actual light, with the real shader.
try {
  for (const locale of process.env.SKIP_STOPS === '1'
    ? []
    : (process.env.LOCALES ?? 'uz,ru,en').split(',')) {
    for (const width of [1440, 390]) {
      const ctx = await context({ viewport: { width, height: width === 390 ? 844 : 1000 } })
      await ctx.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: BASE }])
      const page = await ctx.newPage()
      watch(page)
      for (let r = 0; r < routes.length; r++) {
        await ready(page, routes[r])
        const stops = page.locator('main [data-day]')
        assert.equal(await stops.count(), counts[r], `${locale} ${routes[r]} timetable`)
        for (let i = 0; i < counts[r]; i++) {
          const target = await stops.nth(i).evaluate((element, index) => {
            const rect = element.getBoundingClientRect()
            window.scrollTo({
              top: index === 0 ? 0 : rect.top + scrollY + rect.height / 2 - innerHeight / 2,
              behavior: 'instant',
            })
            const m = Math.round(Number(element.dataset.min) / 5) * 5
            return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
          }, i)
          await page.waitForFunction(
            (clock) => document.querySelector('.uyd-clock b')?.textContent === clock,
            target,
          )
          if (process.env.SECTION_SHOTS !== '0') {
            await page.screenshot({
              path: `${OUT}/${routes[r].slice(1) || 'home'}-${width}-${locale}-${i + 1}.png`,
              timeout: 60000,
            })
          }
        }
        await page.evaluate(() =>
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
        )
        await page.waitForFunction(
          () => document.querySelector('.uyd-clock b')?.textContent === '22:00',
        )
        console.log(`sky stops ✓ ${routes[r]} @${width} [${locale}]`)
      }
      await ctx.close()
    }
  }

  // No JavaScript must leave every stop, sheet and reveal visible. The contact
  // submit guard must remain disabled until its client code can validate/send.
  const noJs = await context({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  const noJsPage = await noJs.newPage()
  for (const route of routes) {
    await noJsPage.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 90000 })
    assert.equal(await noJsPage.locator('.uyd').getAttribute('data-ready'), null)
    const fallbackHeader = await noJsPage.locator('.uyd-top').evaluate((element) => ({
      night: !!document.querySelector('.uyd-opening.uyd-dusk'),
      color: getComputedStyle(element).color,
      backdrop: getComputedStyle(element, '::before').backgroundColor,
    }))
    assert.equal(
      fallbackHeader.color,
      fallbackHeader.night ? 'rgb(255, 255, 255)' : 'rgb(10, 26, 48)',
    )
    if (fallbackHeader.night) assert.equal(fallbackHeader.backdrop, 'rgba(7, 18, 48, 0.72)')
    const sections = await noJsPage.locator('[data-day]').evaluateAll((elements) =>
      elements.map((element) => ({
        opacity: getComputedStyle(element, '::before').opacity,
        background: getComputedStyle(element, '::before').backgroundColor,
      })),
    )
    assert.ok(
      sections.every(
        (section) => section.opacity === '1' && section.background !== 'rgba(0, 0, 0, 0)',
      ),
    )
    assert.ok(
      await noJsPage
        .locator('.uy-reveal')
        .evaluateAll((elements) =>
          elements.every((element) => getComputedStyle(element).opacity === '1'),
        ),
    )
  }
  await noJsPage.goto(BASE + '/contact', { waitUntil: 'domcontentloaded' })
  assert.equal(await noJsPage.locator('button[type=submit]').isDisabled(), true)
  await noJsPage.screenshot({ path: `${OUT}/contact-no-js.png` })
  await noJs.close()
  console.log('no-JavaScript fallbacks and submit guard ✓')

  const noGl = await context()
  await noGl.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl') return null
      return original.call(this, type, ...args)
    }
  })
  const noGlPage = await noGl.newPage()
  watch(noGlPage)
  for (const route of routes) {
    await ready(noGlPage, route, 'off')
    const header = noGlPage.locator('.uyd-top')
    if ((await header.getAttribute('data-tone')) === 'day') {
      assert.equal(
        await header.evaluate((element) =>
          getComputedStyle(element).getPropertyValue('--fg-2').trim(),
        ),
        '#0a1a30',
      )
    }
    assert.ok(await noGlPage.locator('.uyd-sky').isHidden())
    assert.ok(
      await noGlPage
        .locator('[data-day]')
        .evaluateAll((elements) =>
          elements.every((element) => getComputedStyle(element, '::before').opacity === '1'),
        ),
    )
  }
  await noGl.close()
  console.log('no-WebGL fallbacks ✓')

  const interactive = await context({ viewport: { width: 390, height: 844 } })
  const page = await interactive.newPage()
  watch(page)
  await ready(page, '/')
  await page.locator('.uyd-sky').evaluate((element) => {
    window.__marketingCanvas = element
  })
  await page.keyboard.press('Tab')
  assert.equal(
    await page.locator('.uy-skip').evaluate((element) => element === document.activeElement),
    true,
  )
  await page.keyboard.press('Enter')
  assert.equal(
    await page.locator('#main').evaluate((element) => element === document.activeElement),
    true,
  )
  const menu = page.locator('.uyd-menu-btn')
  assert.equal(await menu.getAttribute('aria-label'), en.nav.openMenu)
  await menu.click()
  assert.equal(await menu.getAttribute('aria-expanded'), 'true')
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden')
  await page.keyboard.press('Escape')
  assert.equal(await menu.getAttribute('aria-expanded'), 'false')
  assert.equal(await menu.evaluate((element) => element === document.activeElement), true)
  assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden')
  await menu.click()
  await page.locator('.uyd-drawer').getByRole('link', { name: en.nav.product, exact: true }).click()
  await page.waitForURL(BASE + '/product')
  await page.locator('.uyd-drawer').waitFor({ state: 'detached' })
  assert.equal(await page.locator('.uyd-drawer').count(), 0)
  assert.equal(
    await page.locator('.uyd-sky').evaluate((element) => element === window.__marketingCanvas),
    true,
  )
  await page.goto(BASE + '/product#before-the-bell', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => Math.abs(document.querySelector('#before-the-bell').getBoundingClientRect().top - 92) < 5,
  )
  assert.equal(await page.locator('#while-you-teach').count(), 1)
  assert.equal(await page.locator('#after-the-bell').count(), 1)
  await ready(page, '/')
  const radios = page.locator('.uyd-chip input')
  await page.locator('.uyd-chip').first().click()
  await page.keyboard.press('ArrowRight')
  assert.equal(await radios.nth(1).isChecked(), true)
  assert.notEqual(
    await page
      .locator('.uyd-chip')
      .nth(1)
      .evaluate((element) => getComputedStyle(element).outlineStyle),
    'none',
  )
  await page.keyboard.press('ArrowLeft')
  assert.equal(await radios.first().isChecked(), true)
  await page.getByRole('button', { name: 'O‘zbekcha', exact: true }).click()
  await page.waitForFunction(() => document.documentElement.lang === 'uz')
  await page.getByRole('button', { name: 'Русский', exact: true }).click()
  await page.waitForFunction(() => document.documentElement.lang === 'ru')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await page.waitForFunction(() => document.documentElement.lang === 'en')
  console.log(
    'skip link, drawer, language switch, product anchors and decision keyboard controls ✓',
  )

  await ready(page, '/pricing')
  const questions = page.locator('.uy-faq-q')
  assert.equal(await questions.first().getAttribute('aria-expanded'), 'true')
  await questions.nth(1).click()
  assert.equal(await questions.nth(1).getAttribute('aria-expanded'), 'true')
  assert.equal(await questions.first().getAttribute('aria-expanded'), 'false')
  console.log('FAQ accordion ✓')

  let responseStatus = 500
  const submissions = []
  await page.route(/\/contact(?:\?.*)?$/, async (route) => {
    const request = route.request()
    if (request.method() === 'GET') return route.continue()
    if (request.method() === 'POST') submissions.push(request.postDataJSON())
    await route.fulfill({
      status: request.method() === 'OPTIONS' ? 204 : responseStatus,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type',
        'access-control-allow-methods': 'POST, OPTIONS',
      },
      body: request.method() === 'OPTIONS' ? '' : '{}',
    })
  })
  await ready(page, '/contact')
  const form = en.contact.form
  const submit = page.getByRole('button', { name: form.submit, exact: true })
  await submit.click()
  assert.equal(await page.locator('[aria-invalid=true]').count(), 3)
  assert.equal(
    await page
      .getByLabel(form.name, { exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  )
  await page.getByLabel(form.name, { exact: true }).fill('Marketing QA')
  await page.getByLabel(form.email, { exact: true }).fill('qa@example.test')
  await page.getByLabel(form.subject, { exact: true }).selectOption({ label: form.topics.general })
  await page.getByLabel(form.message, { exact: true }).fill('Local preview verification only.')
  await submit.click()
  await page.locator('.uy-notice-error').getByText(form.errorTitle, { exact: true }).waitFor()
  await page.screenshot({ path: `${OUT}/contact-error.png` })
  responseStatus = 201
  await submit.click()
  await page.locator('.uy-notice-ok').getByText(form.successTitle, { exact: true }).waitFor()
  await page.screenshot({ path: `${OUT}/contact-success.png` })
  assert.equal(submissions.length, 2)
  assert.equal(submissions[0].email, 'qa@example.test')
  await page.getByRole('button', { name: form.again, exact: true }).click()
  assert.equal(await page.getByLabel(form.name, { exact: true }).inputValue(), '')
  await interactive.close()
  console.log('contact validation, POST payload, failure, success and reset (intercepted API) ✓')

  // A dark preference on html must not change the marketing palette or typography.
  const dark = await context({ colorScheme: 'dark' })
  await dark.addInitScript(() =>
    localStorage.setItem(
      'ustoz-ui',
      JSON.stringify({
        state: { theme: 'dark', accent: 'blue', sidebarCollapsed: false },
        version: 0,
      }),
    ),
  )
  const darkPage = await dark.newPage()
  watch(darkPage)
  for (const route of routes) {
    await ready(darkPage, route)
    assert.equal(
      await darkPage
        .locator('.uyd')
        .evaluate((element) => getComputedStyle(element).getPropertyValue('--uy-ink').trim()),
      '#0a1a30',
    )
    assert.equal(
      await darkPage.locator('.uyd').evaluate((element) => getComputedStyle(element).colorScheme),
      'light',
    )
  }
  await dark.close()
  console.log('marketing ignores the global dark preference ✓')

  // Account styles must survive a client-side visit through the marketing shell.
  for (const width of [1440, 390]) {
    const ctx = await context({ viewport: { width, height: width === 390 ? 844 : 1000 } })
    const accountPage = await ctx.newPage()
    watch(accountPage)
    await ready(accountPage, '/login', null)
    await accountPage.locator('.uy-ac-title').waitFor()
    const accountStyles = () =>
      accountPage
        .locator('.uy-ac, .uy-ac-title, .uy-ac-statement, .uy-ac-aside')
        .evaluateAll((elements) =>
          elements.map((element) => {
            const style = getComputedStyle(element)
            return [
              style.fontFamily,
              style.fontSize,
              style.color,
              style.backgroundColor,
              style.backgroundImage,
              style.borderRadius,
            ]
          }),
        )
    const before = await accountStyles()
    await accountPage.locator('.uy-ac-wordmark').click()
    await accountPage.waitForURL(BASE + '/')
    await accountPage.waitForFunction(() => document.querySelector('.uyd')?.dataset.sky === 'on')
    if (width < 720) {
      await accountPage.locator('.uyd-menu-btn').click()
      await accountPage.locator('.uyd-drawer a[href="/login"]').click()
    } else await accountPage.locator('.uyd-login').click()
    await accountPage.waitForURL(BASE + '/login')
    await accountPage.locator('.uy-ac-title').waitFor()
    await accountPage.evaluate(() => document.fonts.ready)
    assert.equal(await accountPage.locator('.uyd').count(), 0)
    assert.deepEqual(await accountStyles(), before)
    await accountPage.screenshot({ path: `${OUT}/login-${width}.png` })
    await ctx.close()
  }
  console.log('login styles unchanged after marketing navigation at desktop and phone widths ✓')

  const motion = await context()
  await motion.addInitScript(() => {
    window.__skyDraws = 0
    const original = WebGLRenderingContext.prototype.drawArrays
    WebGLRenderingContext.prototype.drawArrays = function (...args) {
      if (this.canvas.classList.contains('uyd-sky')) window.__skyDraws++
      return original.apply(this, args)
    }
  })
  const motionPage = await motion.newPage()
  watch(motionPage)
  await ready(motionPage, '/')
  await motionPage.waitForTimeout(300)
  const reducedDraws = await motionPage.evaluate(() => window.__skyDraws)
  await motionPage.waitForTimeout(300)
  assert.equal(await motionPage.evaluate(() => window.__skyDraws), reducedDraws)
  await motionPage.emulateMedia({ reducedMotion: 'no-preference' })
  await motionPage.waitForFunction((count) => window.__skyDraws > count + 2, reducedDraws)
  await motionPage.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const hiddenDraws = await motionPage.evaluate(() => window.__skyDraws)
  await motionPage.waitForTimeout(300)
  assert.equal(await motionPage.evaluate(() => window.__skyDraws), hiddenDraws)
  await motionPage.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await motionPage.waitForFunction((count) => window.__skyDraws > count + 2, hiddenDraws)
  await motion.close()
  console.log('reduced motion is event-only; animation pauses/resumes on visibilitychange ✓')

  assert.deepEqual(runtimeErrors, [])
  console.log('Marketing runtime verification passed.')
} finally {
  await browser.close()
}
