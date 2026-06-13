'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CalendarPlus, Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { CalendarEventItem } from '@app/types'
import { Button, cn } from '@app/ui'
import { AgendaView } from '@/features/calendar/AgendaView'
import { MonthView } from '@/features/calendar/MonthView'
import { TimeGridView } from '@/features/calendar/TimeGridView'
import { CALENDAR_CATEGORIES } from '@/features/calendar/event-style'
import { buildWeekDays, formatMonthTitle } from '@/features/calendar/date-utils'

type PreviewView = 'agenda' | 'month' | 'week'
const VIEWS: PreviewView[] = ['agenda', 'month', 'week']

function buildMockEvents(empty: boolean): CalendarEventItem[] {
  if (empty) return []
  const base = new Date()
  base.setHours(0, 0, 0, 0)
  const at = (dayOffset: number, h: number, m: number) => {
    const d = new Date(base)
    d.setDate(d.getDate() + dayOffset)
    d.setHours(h, m, 0, 0)
    return d.toISOString()
  }
  const ev = (
    id: string,
    title: string,
    type: CalendarEventItem['type'],
    dayOffset: number,
    h: number,
    m: number,
    durMin: number,
    location: string | null = null,
  ): CalendarEventItem => ({
    id,
    title,
    description: null,
    location,
    type,
    startsAt: at(dayOffset, h, m),
    endsAt: at(dayOffset, h, m + durMin),
    allDay: false,
    categoryId: null,
    classroomId: null,
  })
  return [
    ev('e1', 'Algebra · Grade 9-A', 'LESSON', 0, 9, 0, 45, 'Room 204'),
    ev('e2', 'Department meeting', 'MEETING', 0, 12, 30, 45, 'Staff room'),
    ev('e3', 'Office hours', 'PERSONAL', 0, 15, 0, 60),
    ev('e4', 'Geometry · Grade 10-B', 'LESSON', 1, 10, 0, 45, 'Room 118'),
    ev('e5', 'Parent-teacher call', 'GOOGLE', 1, 14, 0, 30),
    ev('e6', 'Biology · Grade 8-C', 'LESSON', 2, 11, 0, 45, 'Lab 2'),
    ev('e7', 'Curriculum planning', 'OTHER', 3, 13, 0, 90),
    ev('e8', 'Chemistry · Grade 11', 'LESSON', 4, 9, 30, 45, 'Lab 1'),
  ]
}

export function PreviewCalendarClient({
  view: initialView,
  empty,
}: {
  view: string
  empty: boolean
}) {
  const t = useTranslations('calendar')
  const [view, setView] = useState<PreviewView>(
    (VIEWS.includes(initialView as PreviewView) ? initialView : 'agenda') as PreviewView,
  )
  const anchor = new Date()
  const events = buildMockEvents(empty)
  const isAgenda = view === 'agenda'

  return (
    <div className={cn('flex flex-col', !isAgenda && 'h-[calc(100dvh-3rem)]')}>
      <div className="flex flex-col gap-3 border-b border-border px-page-x py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">{t('today')}</Button>
          <Button variant="ghost" size="icon" aria-label={t('previous')}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={t('next')}>
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="ml-1 truncate font-display text-lg font-medium tracking-[-0.01em]">
            {formatMonthTitle(anchor)}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label={t('viewLabel')}
            className="flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-card p-0.5"
          >
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                  view === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t(v)}
              </button>
            ))}
          </div>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-3 text-xs font-medium text-foreground">
            <Check className="size-3.5 text-success" />
            <span className="hidden sm:inline">{t('syncedAgo', { time: '5 min ago' })}</span>
          </span>
          <Button size="sm">
            <CalendarPlus className="size-4" />
            <span className="hidden sm:inline">{t('addEvent')}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border px-page-x py-2">
        <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
          {t('legend')}
        </span>
        {CALENDAR_CATEGORIES.map((category) => (
          <span key={category.key} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span aria-hidden="true" className={cn('size-2.5 rounded-full', category.dotClass)} />
            {t(`type.${category.labelKey}`)}
          </span>
        ))}
      </div>

      <div className={cn(isAgenda ? '' : 'min-h-0 flex-1')}>
        {view === 'month' ? (
          <MonthView
            anchor={anchor}
            events={events}
            onSelectSlot={() => undefined}
            onSelectEvent={() => undefined}
            onMoveEvent={() => undefined}
          />
        ) : view === 'agenda' ? (
          <AgendaView events={events} onSelectEvent={() => undefined} onCreate={() => undefined} />
        ) : (
          <TimeGridView
            days={buildWeekDays(anchor)}
            events={events}
            onSelectSlot={() => undefined}
            onSelectEvent={() => undefined}
            onMoveEvent={() => undefined}
            onResizeEvent={() => undefined}
          />
        )}
      </div>
    </div>
  )
}
