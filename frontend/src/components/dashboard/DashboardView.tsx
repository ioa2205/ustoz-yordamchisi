'use client'

/**
 * Today's data layer. Wires the existing TanStack Query hooks — same
 * endpoints and query keys the calendar and classroom pages use — into the
 * per-block states {@link DashboardContent} renders, so each block loads,
 * fails and retries on its own.
 *
 * Time is the viewer's. The server renders the greeting and date with its own
 * clock so the first paint needs no data; once hydrated, the page switches to
 * the browser's clock (the server can't know the teacher's timezone) and keeps
 * ticking, so "in 35 minutes" stays true while the tab is open.
 */

import { useEffect, useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import type { Classroom } from '@app/types'
import { useCalendarEvents } from '@/features/calendar/hooks'
import { useClassrooms } from '@/features/classrooms/hooks'
import { useHydrated } from '@/lib/use-hydrated'
import { formatLongDate } from '@/lib/dates'
import { DashboardContent } from './DashboardContent'
import {
  dayRange,
  localDayKey,
  type DashboardClassroom,
  type DashboardEvent,
  type WidgetStatus,
} from './model'
import { useAttention } from '@/surfaces/today/useAttention'

interface DashboardViewProps {
  firstName: string | null
  hour: number
  dateLabel: string
  nowMs: number
}

export function DashboardView({ firstName, hour, dateLabel, nowMs }: DashboardViewProps) {
  const locale = useLocale()
  const hydrated = useHydrated()
  const clock = useClock(nowMs)
  const now = hydrated ? clock : nowMs

  // The calendar day in the viewer's timezone. Keyed on the date string, so
  // the query refetches at midnight rather than on every tick.
  const day = localDayKey(now)
  const range = useMemo(() => dayRange(day), [day])
  const calendar = useCalendarEvents(range)

  // Same params as the lesson wizard's class picker, so the two share a cache.
  const classroomsQuery = useClassrooms({ archived: false, pageSize: 50 })
  const classrooms = useMemo<DashboardClassroom[]>(
    () =>
      (classroomsQuery.data?.pages.flatMap((page) => page.items) ?? []).map(
        (classroom: Classroom) => ({
          id: classroom.id,
          name: classroom.name,
          subject: classroom.subject,
        }),
      ),
    [classroomsQuery.data],
  )
  const classroomsStatus = toStatus(classroomsQuery)
  const attention = useAttention(classrooms, classroomsStatus)

  const events = useMemo<DashboardEvent[]>(
    () =>
      (calendar.data?.items ?? []).map((event) => ({
        id: event.id,
        title: event.title,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        allDay: Boolean(event.allDay),
        location: event.location,
        type: event.type,
        classroomId: event.classroomId,
      })),
    [calendar.data],
  )

  const localHour = hydrated ? new Date(now).getHours() : hour
  const localDate = hydrated ? formatLongDate(new Date(now), locale) : dateLabel

  return (
    <DashboardContent
      firstName={firstName}
      hour={localHour}
      dateLabel={localDate}
      nowMs={now}
      schedule={{ status: toStatus(calendar), events }}
      classrooms={classrooms}
      attention={{
        status: attention.status,
        students: attention.students,
        hasClassrooms: classrooms.length > 0,
      }}
      onRetry={{
        schedule: () => void calendar.refetch(),
        attention: () =>
          classroomsStatus === 'error' ? void classroomsQuery.refetch() : attention.retry(),
      }}
    />
  )
}

/** Wall-clock time, refreshed every 30 seconds while the page is open. */
function useClock(initial: number): number {
  const [now, setNow] = useState(initial)
  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

function toStatus(query: { isLoading: boolean; isError: boolean }): WidgetStatus {
  if (query.isError) return 'error'
  if (query.isLoading) return 'loading'
  return 'ready'
}
