import { getRequestConfig } from 'next-intl/server'
import { cookies, headers } from 'next/headers'
import {
  defaultLocale,
  localeCookieName,
  negotiateAcceptLanguage,
  normalizeLocale,
  type AppLocale,
} from './i18n-config'

// Re-export client-safe locale config so existing `@/i18n` importers keep working.
// Client components and middleware should import from `@/i18n-config` directly to
// avoid pulling `next/headers` into their bundles.
export {
  locales,
  defaultLocale,
  localeCookieName,
  normalizeLocale,
  negotiateAcceptLanguage,
  type AppLocale,
} from './i18n-config'

const namespaces = [
  'common',
  'auth',
  'nav',
  'dashboard',
  'onboarding',
  'settings',
  'lesson',
  'library',
  'calendar',
  'students',
  'content',
  'classroom',
  'scribe',
  'admin',
  'marketing',
  'lapis',
  'atelier',
  'site',
  'landing',
  'app',
] as const

export default getRequestConfig(async () => {
  const locale = await resolveLocale()
  return {
    locale,
    messages: await loadMessages(locale),
  }
})

export async function resolveLocale(): Promise<AppLocale> {
  const cookieStore = await cookies()
  const cookieLocale = normalizeLocale(cookieStore.get(localeCookieName)?.value)
  if (cookieLocale) return cookieLocale

  const headersList = await headers()
  return negotiateAcceptLanguage(headersList.get('accept-language')) ?? defaultLocale
}

export async function loadMessages(locale: AppLocale) {
  const entries = await Promise.all(
    namespaces.map(async (namespace) => [
      namespace,
      (await import(`../messages/${locale}/${namespace}.json`)).default,
    ]),
  )
  return Object.fromEntries(entries)
}
