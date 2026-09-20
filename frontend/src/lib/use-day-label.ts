'use client'

import { useCallback } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { daysFromToday, formatDayMonth, formatTime, formatWeekday } from '@/lib/dates'

const cap = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/**
 * When something is coming, the way a teacher says it: "Bugun, 09:00",
 * "Ertaga, 10:00", "Juma, 09:00" within the week, then "15-sentabr, 09:00".
 * Pass `time: false` for the day alone.
 */
export function useDayLabel(): (iso: string | Date, options?: { time?: boolean }) => string {
  const t = useTranslations('common.days')
  const locale = useLocale()
  return useCallback(
    (value, options) => {
      const date = typeof value === 'string' ? new Date(value) : value
      if (Number.isNaN(date.getTime())) return ''
      const diff = daysFromToday(date)
      const day =
        diff === 0
          ? t('today')
          : diff === 1
            ? t('tomorrow')
            : diff === -1
              ? t('yesterday')
              : diff > 1 && diff < 7
                ? cap(formatWeekday(date, locale))
                : formatDayMonth(date, locale)
      return options?.time === false ? day : `${day}, ${formatTime(date, locale)}`
    },
    [t, locale],
  )
}
