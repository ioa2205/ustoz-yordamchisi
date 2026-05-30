'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../lib/cn'

export interface MonthCalendarDayMeta {
  className?: string
  label?: string
  disabled?: boolean
}

export interface MonthCalendarProps {
  /** Visible month as `YYYY-MM`. */
  month: string
  /** Selected day as `YYYY-MM-DD`. */
  selected?: string
  onSelect?: (date: string) => void
  onMonthChange?: (month: string) => void
  /** Per-day styling/label, e.g. attendance heat-map coloring. */
  getDayMeta?: (date: string) => MonthCalendarDayMeta | undefined
  locale?: string
  /** 0 = Sunday, 1 = Monday (default). */
  weekStartsOn?: 0 | 1
  className?: string
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function ymd(year: number, month1: number, day: number): string {
  return `${year}-${pad(month1)}-${pad(day)}`
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return month
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function MonthCalendar({
  month,
  selected,
  onSelect,
  onMonthChange,
  getDayMeta,
  locale = 'en',
  weekStartsOn = 1,
  className,
}: MonthCalendarProps) {
  const [year, month1] = month.split('-').map(Number)
  const today = ymd(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate())

  const { weekdayLabels, title, cells } = React.useMemo(() => {
    const y = year ?? new Date().getFullYear()
    const m = month1 ?? new Date().getMonth() + 1
    const first = new Date(y, m - 1, 1)
    const daysInMonth = new Date(y, m, 0).getDate()

    // Leading blanks so day 1 lands under its weekday.
    const firstDow = first.getDay() // 0=Sun
    const lead = (firstDow - weekStartsOn + 7) % 7

    const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    const weekdays: string[] = []
    for (let i = 0; i < 7; i += 1) {
      // 2024-01-07 is a Sunday; offset by weekStartsOn.
      const ref = new Date(2024, 0, 7 + ((i + weekStartsOn) % 7))
      weekdays.push(dayFmt.format(ref))
    }

    const titleFmt = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
    const grid: Array<{ date: string; day: number } | null> = []
    for (let i = 0; i < lead; i += 1) grid.push(null)
    for (let d = 1; d <= daysInMonth; d += 1) grid.push({ date: ymd(y, m, d), day: d })
    while (grid.length % 7 !== 0) grid.push(null)

    return { weekdayLabels: weekdays, title: titleFmt.format(first), cells: grid }
  }, [year, month1, locale, weekStartsOn])

  return (
    <div className={cn('w-full select-none', className)}>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent-50 hover:text-foreground"
          onClick={() => onMonthChange?.(shiftMonth(month, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-medium capitalize">{title}</span>
        <button
          type="button"
          aria-label="Next month"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent-50 hover:text-foreground"
          onClick={() => onMonthChange?.(shiftMonth(month, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekdayLabels.map((w) => (
          <div key={w} className="py-1 text-center text-[11px] font-medium text-muted-foreground">
            {w}
          </div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`blank-${idx}`} />
          const meta = getDayMeta?.(cell.date)
          const isSelected = selected === cell.date
          const isToday = today === cell.date
          return (
            <button
              key={cell.date}
              type="button"
              disabled={meta?.disabled}
              title={meta?.label}
              aria-pressed={isSelected}
              onClick={() => onSelect?.(cell.date)}
              className={cn(
                'relative flex h-9 items-center justify-center rounded-md text-sm transition-colors',
                'hover:bg-accent-50 disabled:pointer-events-none disabled:opacity-40',
                isToday && 'font-semibold',
                isSelected && 'ring-2 ring-ring ring-offset-1',
                meta?.className,
              )}
            >
              {cell.day}
            </button>
          )
        })}
      </div>
    </div>
  )
}
