'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { localeCookieName, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { LOCALE_LABELS } from '../nav'

export function LangSwitch() {
  const locale = useLocale()
  const t = useTranslations('site.nav')
  const router = useRouter()
  function choose(next: AppLocale) {
    if (next === locale) return
    setBrowserCookie(localeCookieName, next)
    router.refresh()
  }
  return (
    <div className="uyd-lang" role="group" aria-label={t('language')}>
      {(['uz', 'ru', 'en'] as const).map((item) => (
        <button
          key={item}
          type="button"
          lang={item}
          aria-label={LOCALE_LABELS[item].long}
          aria-pressed={locale === item}
          onClick={() => choose(item)}
        >
          {item}
        </button>
      ))}
    </div>
  )
}
