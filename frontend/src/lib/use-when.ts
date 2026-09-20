'use client'

import { useCallback } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { relativeTime } from '@/components/notifications/notice-model'
import { formatDayMonth } from '@/lib/dates'

/**
 * "Hozirgina" · "12 daqiqa oldin" · "Kecha" · "3 kun oldin" · "8-sentabr" —
 * how long ago something changed, the way a person says it. Uzbek dates are
 * spelled by `lib/dates`, never by the browser's Intl.
 */
export function useWhen(): (iso: string | null | undefined) => string {
  const t = useTranslations('common.when')
  const locale = useLocale()
  return useCallback(
    (iso) => {
      if (!iso) return ''
      const parsed = Date.parse(iso)
      if (Number.isNaN(parsed)) return ''
      const when = relativeTime(iso, Date.now())
      switch (when.unit) {
        case 'now':
          return t('now')
        case 'yesterday':
          return t('yesterday')
        case 'minutes':
        case 'hours':
        case 'days':
          return t(when.unit, { count: when.count })
        default:
          return formatDayMonth(new Date(parsed), locale)
      }
    },
    [t, locale],
  )
}
