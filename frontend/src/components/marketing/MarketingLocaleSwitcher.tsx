'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Globe } from 'lucide-react'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'

const labels: Record<AppLocale, string> = {
  en: 'English',
  ru: 'Русский',
  uz: "O'zbek",
}

/**
 * Native-select locale switcher for the marketing site. Deliberately avoids the
 * radix `Select` used in the app shell to keep the marketing JS bundle minimal.
 * Sets the `NEXT_LOCALE` cookie and refreshes so the server re-renders with the
 * new locale.
 */
export function MarketingLocaleSwitcher() {
  const locale = useLocale() as AppLocale
  const router = useRouter()
  const t = useTranslations('marketing')

  function onChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value
    setBrowserCookie(localeCookieName, next)
    router.refresh()
  }

  return (
    <label className="relative inline-flex items-center">
      <Globe className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">{t('nav.language')}</span>
      <select
        value={locale}
        onChange={onChange}
        aria-label={t('nav.language')}
        className="h-9 cursor-pointer appearance-none rounded-md border border-border bg-background py-1 pl-8 pr-7 text-sm text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {locales.map((item) => (
          <option key={item} value={item}>
            {labels[item]}
          </option>
        ))}
      </select>
      <svg
        className="pointer-events-none absolute right-2 size-4 text-muted-foreground"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
      >
        <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  )
}
