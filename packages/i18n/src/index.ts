import { IntlMessageFormat } from 'intl-messageformat'
import en from './en.json' with { type: 'json' }
import ru from './ru.json' with { type: 'json' }
import uz from './uz.json' with { type: 'json' }

export type SupportedLocale = 'en' | 'ru' | 'uz'
export type Dict = typeof en

const DICTS: Record<SupportedLocale, Dict> = { en, ru, uz }

export function normalizeLocale(locale?: string | null): SupportedLocale {
  const value = locale?.toLowerCase()
  if (value === 'ru' || value === 'uz') return value
  return 'en'
}

export function getDict(locale?: string | null): Dict {
  return DICTS[normalizeLocale(locale)]
}

export function t(
  locale: string | null | undefined,
  key: string,
  vars: Record<string, string | number | boolean | Date | null | undefined> = {},
): string {
  const message = lookup(getDict(locale), key)
  const formatter = new IntlMessageFormat(message, normalizeLocale(locale))
  return String(formatter.format(vars))
}

function lookup(dict: unknown, key: string): string {
  const value = key.split('.').reduce<unknown>((current, part) => {
    if (current && typeof current === 'object' && part in current) {
      return (current as Record<string, unknown>)[part]
    }
    return undefined
  }, dict)
  if (typeof value !== 'string') {
    throw new Error(`Missing i18n message: ${key}`)
  }
  return value
}
