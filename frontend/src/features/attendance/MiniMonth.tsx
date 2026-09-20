'use client'

import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDayMonth, formatMonth } from '@/lib/dates'

export type DayHeat = 'low' | 'mid' | 'high'

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/**
 * A month of days to pick from, Monday first. Each day can carry a soft
 * tint (how the day went) and a label for assistive tech.
 */
export function MiniMonth({
  month,
  selected,
  onSelect,
  onMonthChange,
  dayMeta,
  labels,
}: {
  /** `YYYY-MM` */
  month: string
  /** `YYYY-MM-DD` */
  selected: string
  onSelect: (day: string) => void
  onMonthChange: (month: string) => void
  dayMeta?: ((day: string) => { heat?: DayHeat | undefined; label?: string | undefined } | undefined) | undefined
  labels: { prev: string; next: string }
}) {
  const locale = useLocale()
  const weekdays = useTranslations('common').raw('weekdaysShort') as string[]
  const [y, m] = month.split('-').map(Number) as [number, number]
  const first = new Date(y, m - 1, 1)
  const days = new Date(y, m, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const today = isoDay(new Date())

  const shift = (delta: number) => {
    const d = new Date(y, m - 1 + delta, 1)
    onMonthChange(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`)
  }

  return (
    <div className="ua-mm">
      <div className="ua-mm-head">
        <button type="button" className="ua-icon" onClick={() => shift(-1)} aria-label={labels.prev}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <b>{formatMonth(first, locale, true)}</b>
        <button type="button" className="ua-icon" onClick={() => shift(1)} aria-label={labels.next}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="ua-mm-grid" role="grid">
        {weekdays.map((name) => (
          <span key={name} className="ua-mm-wd" aria-hidden="true">
            {name}
          </span>
        ))}
        {Array.from({ length: lead }, (_, index) => (
          <span key={`lead-${index}`} aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const date = new Date(y, m - 1, index + 1)
          const key = isoDay(date)
          const meta = dayMeta?.(key)
          const weekend = date.getDay() === 0 || date.getDay() === 6
          return (
            <button
              key={key}
              type="button"
              className="ua-mm-day"
              data-heat={meta?.heat}
              data-weekend={weekend ? '' : undefined}
              data-today={key === today ? '' : undefined}
              aria-pressed={key === selected}
              aria-label={[formatDayMonth(date, locale), meta?.label].filter(Boolean).join(', ')}
              onClick={() => onSelect(key)}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
