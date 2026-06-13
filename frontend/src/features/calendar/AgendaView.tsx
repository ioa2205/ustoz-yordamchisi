'use client'

import { useTranslations } from 'next-intl'
import { CalendarPlus, MapPin } from 'lucide-react'
import type { CalendarEventItem } from '@app/types'
import { Button, EmptyState, Skeleton, cn } from '@app/ui'
import { formatTime, isSameDay } from './date-utils'
import { categoryFor, groupEventsByDay } from './event-style'

/**
 * Agenda view — a chronological, day-grouped list of events. This is the mobile
 * default (plan.md §2.7: month grids don't work on phones) and a calm reading
 * surface on desktop too. Read-focused: tap an event to edit, or use the empty
 * state's action to create the first one.
 */
export function AgendaView({
  events,
  onSelectEvent,
  onCreate,
  isLoading = false,
}: {
  events: CalendarEventItem[]
  onSelectEvent: (event: CalendarEventItem) => void
  onCreate: () => void
  isLoading?: boolean
}) {
  const t = useTranslations('calendar')
  const byDay = groupEventsByDay(events)
  const dayKeys = [...byDay.keys()].sort()
  const today = new Date()

  if (isLoading && dayKeys.length === 0) {
    return (
      <div
        className="mx-auto max-w-3xl space-y-3 px-page-x py-4"
        role="status"
        aria-busy="true"
      >
        <Skeleton className="h-6 w-40" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-stretch gap-3 rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-9 w-12 shrink-0" />
            <div className="flex-1 space-y-2 py-0.5">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (dayKeys.length === 0) {
    return (
      <div className="px-page-x py-10">
        <EmptyState
          icon={<CalendarPlus className="size-5" />}
          title={t('noEvents')}
          description={t('noEventsBody')}
          action={
            <Button onClick={onCreate}>
              <CalendarPlus className="size-4" />
              {t('addEvent')}
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-page-x py-4 pb-10">
      {dayKeys.map((key) => {
        const dayEvents = byDay.get(key) ?? []
        const date = new Date(`${key}T00:00:00`)
        const isToday = isSameDay(date, today)
        return (
          <section key={key} aria-label={formatDayHeading(date)}>
            <div className="sticky top-0 z-10 -mx-1 mb-2 flex items-baseline gap-2 bg-background/80 px-1 py-1 backdrop-blur-sm">
              <span
                className={cn(
                  'font-display text-lg font-medium tracking-[-0.01em]',
                  isToday && 'text-accent',
                )}
              >
                {date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}
              </span>
              <span className="font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground">
                {isToday
                  ? t('today')
                  : date.toLocaleDateString(undefined, { weekday: 'long' })}
              </span>
            </div>

            <ul className="space-y-1.5">
              {dayEvents.map((event) => {
                const category = categoryFor(event.type)
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      data-testid={`cal-event-${event.id}`}
                      onClick={() => onSelectEvent(event)}
                      className="flex w-full items-stretch gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-border-strong hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex w-16 shrink-0 flex-col items-end pt-0.5 text-right">
                        {event.allDay ? (
                          <span className="font-mono text-[0.7rem] uppercase tracking-[0.08em] text-muted-foreground">
                            {t('allDay')}
                          </span>
                        ) : (
                          <>
                            <span className="font-mono text-sm font-medium tabular-nums">
                              {formatTime(new Date(event.startsAt))}
                            </span>
                            <span className="font-mono text-[0.7rem] tabular-nums text-muted-foreground">
                              {formatTime(new Date(event.endsAt))}
                            </span>
                          </>
                        )}
                      </div>
                      <span
                        aria-hidden="true"
                        className={cn('w-1 shrink-0 rounded-full', category.dotClass)}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{event.title}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <span
                              aria-hidden="true"
                              className={cn('size-2 rounded-full', category.dotClass)}
                            />
                            {t(`type.${category.labelKey}`)}
                          </span>
                          {event.location ? (
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <MapPin className="size-3 shrink-0" />
                              <span className="truncate">{event.location}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function formatDayHeading(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}
