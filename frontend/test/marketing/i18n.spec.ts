import { describe, it, expect } from 'vitest'
import en from '../../messages/en/marketing.json'
import ru from '../../messages/ru/marketing.json'
import uz from '../../messages/uz/marketing.json'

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
