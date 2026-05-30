/**
 * Client-safe locale configuration. Kept free of `next/headers` and
 * `next-intl/server` so `'use client'` components (LocaleSwitcher, CommandPalette)
 * and the edge middleware can import these constants without pulling
 * server-only modules into their bundles.
 */
export const locales = ['en', 'ru', 'uz'] as const
export type AppLocale = (typeof locales)[number]
export const defaultLocale: AppLocale = 'en'
export const localeCookieName = 'NEXT_LOCALE'

export function normalizeLocale(value: string | undefined | null): AppLocale | null {
  if (!value) return null
  const normalized = value.toLowerCase().split('-')[0]
  return locales.includes(normalized as AppLocale) ? (normalized as AppLocale) : null
}

export function negotiateAcceptLanguage(header: string | null): AppLocale | null {
  if (!header) return null
  const candidates = header
    .split(',')
    .map((part) => {
      const [rawLocale, rawQ] = part.trim().split(';q=')
      return {
        locale: normalizeLocale(rawLocale),
        q: rawQ ? Number(rawQ) : 1,
      }
    })
    .filter((item): item is { locale: AppLocale; q: number } => !!item.locale)
    .sort((a, b) => b.q - a.q)

  return candidates[0]?.locale ?? null
}
