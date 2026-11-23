'use client'

import { useMemo } from 'react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import { formatLongDate, formatWeekday } from '@/lib/dates'
import { localDateKey, monthGridDays, parseLocalDate, prepState } from '../week-model'

export interface MonthGridProps {
  date: string
  now: Date | null
  events: CalendarEventItem[]
  onSelectDay: (date: string) => void
}

function dotTone(event: CalendarEventItem): 'ready' | 'draft' | 'none' | 'personal' | 'neutral' {
  const prep = prepState(event)
  if (prep === 'ready' || prep === 'draft' || prep === 'none') return prep
  if (event.type === 'PERSONAL') return 'personal'
  return 'neutral'
}

export function MonthGrid({ date, now, events, onSelectDay }: MonthGridProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const todayKey = now ? localDateKey(now) : null
  const activeDate = parseLocalDate(date)
  const activeMonth = activeDate.getMonth()
  const activeYear = activeDate.getFullYear()

  const cells = useMemo(() => monthGridDays(date), [date])

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>()
    for (const event of events) {
      const key = localDateKey(new Date(event.startsAt))
      const list = map.get(key)
      if (list) list.push(event)
      else map.set(key, [event])
    }
    return map
  }, [events])

  const weekdayHeaders = useMemo(() => {
    const mon = parseLocalDate(cells[0] ?? date)
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)
      return formatWeekday(d, locale).slice(0, 3)
    })
  }, [cells, date, locale])

  return (
    <section className="yd-week-card yd-month" aria-label={t('week.views.month')}>
      <div className="yd-month-weekdays" aria-hidden="true">
        {weekdayHeaders.map((label, idx) => (
          <span key={idx}>{label}</span>
        ))}
      </div>

      <div className="yd-month-grid">
        {cells.map((day) => {
          const d = parseLocalDate(day)
          const dayEvents = byDay.get(day) ?? []
          const isOutside = d.getMonth() !== activeMonth || d.getFullYear() !== activeYear
          const isToday = day === todayKey
          const isSelected = day === date

          return (
            <button
              key={day}
              type="button"
              className="yd-month-cell"
              data-outside={isOutside ? '' : undefined}
              data-today={isToday ? '' : undefined}
              data-selected={isSelected ? '' : undefined}
              aria-label={formatLongDate(d, locale)}
              onClick={() => onSelectDay(day)}
            >
              <span className="yd-month-num">{d.getDate()}</span>
              {dayEvents.length > 0 ? (
                <span className="yd-month-dots" aria-hidden="true">
                  {dayEvents.slice(0, 6).map((event) => (
                    <span key={event.id} className="yd-month-dot" data-tone={dotTone(event)} />
                  ))}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    </section>
  )
}
