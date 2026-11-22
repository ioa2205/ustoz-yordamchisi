import { describe, it, expect, vi } from 'vitest'
import en from '../../messages/en/site.json'

// `buildMarketingMetadata` reads strings via next-intl's server `getTranslations`.
// There is no Next request context in a unit test, so we mock it to resolve
// dotted keys against the real English `site` dictionary — the source of truth
// for the public site's copy and metadata.
function lookup(obj: unknown, key: string): string {
  return key.split('.').reduce<unknown>((o, k) => {
    if (o && typeof o === 'object' && k in o) return (o as Record<string, unknown>)[k]
    return undefined
  }, obj) as string
}

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => lookup(en, key),
  getLocale: async () => 'en',
}))

const { buildMarketingMetadata, MARKETING_PATHS } = await import('@/lib/marketing/seo')
const sitemap = (await import('@/app/sitemap')).default
const robots = (await import('@/app/robots')).default
const manifest = (await import('@/app/manifest')).default

const BASE = 'http://localhost:3000'

describe('marketing metadata', () => {
  it('builds home metadata with title, description, canonical, OG image, and Twitter card', async () => {
    const md = await buildMarketingMetadata('home')
    expect(String(md.title)).toContain('Ustoz-Yordamchisi')
    expect(md.description).toBeTruthy()
    expect(md.alternates?.canonical).toBe(`${BASE}/`)

    const ogImages = md.openGraph?.images as Array<{ url: string }>
    expect(ogImages[0]?.url).toContain('/og?title=')
    expect(md.twitter && 'card' in md.twitter ? md.twitter.card : undefined).toBe('summary_large_image')
  })

  it('gives every page a non-empty title, description, and a self canonical', async () => {
    for (const page of Object.keys(MARKETING_PATHS) as (keyof typeof MARKETING_PATHS)[]) {
      const md = await buildMarketingMetadata(page)
      expect(String(md.title).length).toBeGreaterThan(0)
      expect(String(md.description).length).toBeGreaterThan(0)
      expect(md.alternates?.canonical).toBe(`${BASE}${MARKETING_PATHS[page]}`)
    }
  })
})

describe('robots', () => {
  it('allows crawling, blocks the app, and points at the sitemap', () => {
    const r = robots()
    const rule = Array.isArray(r.rules) ? r.rules[0]! : r.rules!
    expect(rule.allow).toBe('/')
    expect(rule.disallow).toContain('/admin')
    expect(r.sitemap).toBe(`${BASE}/sitemap.xml`)
    expect(r.host).toBe(BASE)
  })
})

describe('sitemap', () => {
  it('lists every marketing route with a priority', () => {
    const urls = sitemap().map((e) => e.url)
    for (const path of [
      '/',
      '/product',
      '/for-schools',
      '/pricing',
      '/contact',
      '/privacy',
      '/terms',
    ]) {
      expect(urls).toContain(`${BASE}${path}`)
    }
    expect(sitemap().every((e) => typeof e.priority === 'number')).toBe(true)
    expect(urls).not.toContain(`${BASE}/about`)
  })
})

describe('manifest', () => {
  it('has a name, theme color, and at least one icon', () => {
    const m = manifest()
    expect(m.name).toContain('Ustoz')
    expect(m.theme_color).toBeTruthy()
    expect((m.icons ?? []).length).toBeGreaterThan(0)
  })
})
