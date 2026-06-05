'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@app/ui'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'

const labels: Record<AppLocale, string> = {
  en: 'English',
  ru: 'Русский',
  uz: "O'zbek",
}

export function LocaleSwitcher() {
  const locale = useLocale() as AppLocale
  const router = useRouter()
  const t = useTranslations('common')

  function onChange(nextLocale: string) {
    setBrowserCookie(localeCookieName, nextLocale)
    router.refresh()
  }

  return (
    <Select value={locale} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-32" aria-label={t('language')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((item) => (
          <SelectItem key={item} value={item}>
            {labels[item]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
