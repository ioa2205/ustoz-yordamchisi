'use client'

/**
 * Dashboard data layer (Phase 3). Wires the existing TanStack Query hooks —
 * same endpoints, same query keys as the rest of the app (plan.md §3: data
 * sources / query keys unchanged) — into the per-widget loading / error /
 * ready states {@link DashboardContent} renders. Each widget owns its own
 * fetch so it can show its own skeleton and retry independently.
 *
 * The greeting (name + time-of-day) is computed on the server and passed down,
 * so the emotional first line paints instantly with no loading flash; only the
 * data widgets stream in.
 */

import { useMemo } from 'react'
import type { Classroom } from '@app/types'
import { useCalendarEvents } from '@/features/calendar/hooks'
import { useClassrooms } from '@/features/classrooms/hooks'
import { useLibrary } from '@/features/library/hooks'
import {
  DashboardContent,
  type DashboardClassroom,
  type DashboardLibraryItem,
  type DashboardScheduleEvent,
  type WidgetData,
  type WidgetStatus,
} from './DashboardContent'

const DAY_MS = 24 * 60 * 60 * 1000

interface DashboardViewProps {
  fullName: string | null
  hour: number
  dateLabel: string
  nowMs: number
}

export function DashboardView({ fullName, hour, dateLabel, nowMs }: DashboardViewProps) {
  // Window = the same "next 24h" the previous dashboard used. Derived from the
  // server `nowMs` so the query key stays stable across re-renders.
  const range = useMemo(
    () => ({
      from: new Date(nowMs).toISOString(),
      to: new Date(nowMs + DAY_MS).toISOString(),
    }),
    [nowMs],
  )

  const calendar = useCalendarEvents(range)
  const classroomsQuery = useClassrooms({ pageSize: 5 })
  const libraryQuery = useLibrary({})

  const schedule: WidgetData<DashboardScheduleEvent> = {
    status: toStatus(calendar),
    items: (calendar.data?.items ?? []).map((event) => ({
      id: event.id,
      title: event.title,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: event.location,
      type: event.type,
      classroomId: event.classroomId,
    })),
  }

  const classrooms: WidgetData<DashboardClassroom> = {
    status: toStatus(classroomsQuery),
    hasMore: classroomsQuery.hasNextPage,
    items: (classroomsQuery.data?.pages.flatMap((page) => page.items) ?? []).map(
      (classroom: Classroom) => ({
        id: classroom.id,
        name: classroom.name,
        subject: classroom.subject,
        studentCount: classroom.studentCount,
      }),
    ),
  }

  const library: WidgetData<DashboardLibraryItem> = {
    status: toStatus(libraryQuery),
    hasMore: libraryQuery.hasNextPage,
    items: (libraryQuery.data?.pages.flatMap((page) => page.items) ?? []).map(
      (item) => ({
        id: String(item.id),
        title: typeof item.title === 'string' ? item.title : '',
        type: String(item.type ?? ''),
        subject: typeof item.subject === 'string' ? item.subject : undefined,
        gradeLevel: typeof item.gradeLevel === 'string' ? item.gradeLevel : null,
      }),
    ),
  }

  return (
    <DashboardContent
      fullName={fullName}
      hour={hour}
      dateLabel={dateLabel}
      nowMs={nowMs}
      schedule={schedule}
      classrooms={classrooms}
      library={library}
      onRetry={{
        schedule: () => void calendar.refetch(),
        classrooms: () => void classroomsQuery.refetch(),
        library: () => void libraryQuery.refetch(),
      }}
    />
  )
}

function toStatus(query: {
  isLoading: boolean
  isError: boolean
}): WidgetStatus {
  if (query.isError) return 'error'
  if (query.isLoading) return 'loading'
  return 'ready'
}
