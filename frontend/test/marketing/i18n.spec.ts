import { describe, it, expect } from 'vitest'
import en from '../../messages/en/marketing.json'
import ru from '../../messages/ru/marketing.json'
import uz from '../../messages/uz/marketing.json'
import siteEn from '../../messages/en/site.json'
import siteRu from '../../messages/ru/site.json'
import siteUz from '../../messages/uz/site.json'

function keyPaths(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object') return [prefix]
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k
    return v && typeof v === 'object' ? keyPaths(v, path) : [path]
  })
}

function valueAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => {
    if (o && typeof o === 'object' && k in o) return (o as Record<string, unknown>)[k]
    return undefined
  }, obj)
}

describe('marketing i18n', () => {
  const enKeys = keyPaths(en).sort()

  it('en/ru/uz dictionaries share an identical key structure', () => {
    expect(keyPaths(ru).sort()).toEqual(enKeys)
    expect(keyPaths(uz).sort()).toEqual(enKeys)
  })

  it('has no empty string values in any locale', () => {
    for (const dict of [en, ru, uz]) {
      for (const path of keyPaths(dict)) {
        expect(String(valueAt(dict, path)).trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('switching locale actually changes the rendered copy', () => {
    // The hero headline lives at `home.hero.title` (the top-level `hero` key
    // only holds shared CTA copy). Assert across all three locales.
    expect(en.home.hero.title).not.toEqual(ru.home.hero.title)
    expect(en.home.hero.title).not.toEqual(uz.home.hero.title)
    expect(ru.home.hero.title).not.toEqual(uz.home.hero.title)
    expect(en.nav.features).not.toEqual(ru.nav.features)
    expect(en.pricingPage.tiers.free.cta).not.toEqual(ru.pricingPage.tiers.free.cta)
  })
})

describe('public site i18n', () => {
  const enKeys = keyPaths(siteEn).sort()

  it('en/ru/uz dictionaries share an identical key structure', () => {
    expect(keyPaths(siteRu).sort()).toEqual(enKeys)
    expect(keyPaths(siteUz).sort()).toEqual(enKeys)
  })

  it('has no empty string values in any locale', () => {
    for (const dict of [siteEn, siteRu, siteUz]) {
      for (const path of keyPaths(dict)) {
        expect(String(valueAt(dict, path)).trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('every page has metadata in every locale', () => {
    const pages = ['home', 'product', 'features', 'how', 'schools', 'pricing', 'about', 'contact', 'privacy', 'terms']
    for (const dict of [siteEn, siteRu, siteUz]) {
      for (const page of pages) {
        expect(String(valueAt(dict, `meta.${page}.title`)).length).toBeGreaterThan(0)
        expect(String(valueAt(dict, `meta.${page}.description`)).length).toBeGreaterThan(0)
      }
    }
  })

  it('switching locale actually changes the rendered copy', () => {
    // The hero headline is split into `lead` (ink) + `tail` (accent) so each
    // language controls where the colour break falls.
    expect(siteEn.home.hero.lead).not.toEqual(siteRu.home.hero.lead)
    expect(siteEn.home.hero.tail).not.toEqual(siteUz.home.hero.tail)
    expect(siteRu.home.hero.lead).not.toEqual(siteUz.home.hero.lead)
    expect(siteEn.nav.features).not.toEqual(siteRu.nav.features)
    expect(siteEn.pricing.plans.free.cta).not.toEqual(siteRu.pricing.plans.free.cta)
  })

  // The brand name is a proper noun: it must NOT be translated or transliterated.
  it('keeps the brand name identical across locales', () => {
    expect(siteRu.brand).toEqual(siteEn.brand)
    expect(siteUz.brand).toEqual(siteEn.brand)
  })
})
