'use client'

import '@/styles/desk-classes.css'
import { useEffect, useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import type {
  AttendanceRoster,
  Classroom,
  GradebookResponse,
  Intervention,
} from '@app/types'
import type { WidgetStatus } from '@/components/dashboard/model'
import { getFromCacheList } from '@/features/_shared/format'
import { useUpcomingLessons } from '@/features/classrooms/class-pulse'
import { useClassrooms } from '@/features/classrooms/hooks'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { routes } from '@/lib/routes'
import { useNow } from '@/lib/time/useNow'
import { useDayLabel } from '@/lib/use-day-label'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { localDateKey } from '@/surfaces/today/today-model'
import { gradebookTrend, todayAttendanceSummary } from './classes-model'
import { ClassesContent, type ClassesShelf } from './ClassesContent'
import type { ClassCoverData } from './parts/ClassCover'
import { ClassDialog } from './parts/ClassDialog'

const MAX_ENRICHED_COVERS = 24

export function ClassesView({
  initialArchived = false,
}: {
  initialArchived?: boolean | undefined
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const now = useNow()
  const dayLabel = useDayLabel()

  const shelfParam = searchParams.get('archived')
  const shelf: ClassesShelf =
    shelfParam === '1' || shelfParam === 'true' || (shelfParam === null && initialArchived)
      ? 'archived'
      : 'active'

  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim(), 250)
  const [dialogOpen, setDialogOpen] = useState(false)

  // Support `routes.classes() + '#add'` used by Today's FirstRun card.
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#add') {
        setDialogOpen(true)
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
    checkHash()
    window.addEventListener('hashchange', checkHash)
    return () => window.removeEventListener('hashchange', checkHash)
  }, [])

  const activeQuery = useClassrooms({
    archived: false,
    pageSize: 50,
    ...(q ? { search: q } : {}),
  })
  const archivedQuery = useClassrooms({
    archived: true,
    pageSize: 50,
    ...(q ? { search: q } : {}),
  })
  const currentQuery = shelf === 'active' ? activeQuery : archivedQuery
  const classrooms = useMemo(
    () => getFromCacheList<Classroom>(currentQuery.data?.pages),
    [currentQuery.data],
  )

  const upcoming = useUpcomingLessons()
  const todayKey = now ? localDateKey(now) : null
  const enrichedIds = useMemo(
    () => classrooms.slice(0, MAX_ENRICHED_COVERS).map((c) => c.id),
    [classrooms],
  )

  const attendanceQueries = useQueries({
    queries: enrichedIds.map((id) => ({
      queryKey: todayKey
        ? qk.classrooms.attendance(id, todayKey)
        : qk.classrooms.attendance('__noop__', ''),
      enabled: Boolean(todayKey && shelf === 'active'),
      staleTime: 2 * 60_000,
      queryFn: async (): Promise<AttendanceRoster> =>
        call(
          api.GET('/classrooms/{id}/attendance', {
            params: { path: { id }, query: { date: todayKey! } },
          }),
        ),
    })),
  })

  const interventionQueries = useQueries({
    queries: enrichedIds.map((id) => ({
      queryKey: qk.classrooms.interventions(id),
      enabled: shelf === 'active',
      staleTime: 5 * 60_000,
      queryFn: async (): Promise<Intervention[]> =>
        call(
          api.GET('/classrooms/{id}/interventions', {
            params: { path: { id } },
          }),
        ),
    })),
  })

  // Distinct prefix so single-page summary cache never collides with `useGradebook`'s infinite query.
  const gradebookQueries = useQueries({
    queries: enrichedIds.map((id) => ({
      queryKey: ['classrooms', 'gradebook-summary', id] as const,
      staleTime: 5 * 60_000,
      queryFn: async (): Promise<GradebookResponse> =>
        call(
          api.GET('/classrooms/{id}/gradebook', {
            params: { path: { id }, query: { limit: 100 } },
          }),
        ),
    })),
  })

  const attendanceStamp = attendanceQueries.map((item) => item.dataUpdatedAt).join(':')
  const interventionStamp = interventionQueries.map((item) => item.dataUpdatedAt).join(':')
  const gradebookStamp = gradebookQueries.map((item) => item.dataUpdatedAt).join(':')

  const items = useMemo<ClassCoverData[]>(() => {
    const indexById = new Map(enrichedIds.map((id, idx) => [id, idx]))
    return classrooms.map((classroom) => {
      const idx = indexById.get(classroom.id)
      const isArchived = Boolean(classroom.isArchived || classroom.archivedAt)
      const next = !isArchived ? upcoming.byClass.get(classroom.id) : undefined
      const nextLessonLabel = next ? dayLabel(next.startsAt) : null

      const attData = idx !== undefined ? attendanceQueries[idx]?.data : undefined
      const attendanceToday = todayAttendanceSummary(attData)

      const invData = idx !== undefined ? interventionQueries[idx]?.data : undefined
      const suggestedCount = !isArchived && invData
        ? invData.filter((plan) => plan.status === 'SUGGESTED').length
        : 0

      const gbData = idx !== undefined ? gradebookQueries[idx]?.data : undefined
      const sparkline = gbData
        ? gradebookTrend(gbData.assignments, gbData.grades).map((point) => point.avgPct)
        : []

      return {
        classroom,
        studentCount: classroom.studentCount ?? 0,
        nextLessonLabel,
        attendanceToday,
        sparkline,
        suggestedCount,
        isArchived,
      }
    })
    // Query result arrays get fresh references each render; version stamps track changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    classrooms,
    enrichedIds,
    upcoming.byClass,
    dayLabel,
    attendanceStamp,
    interventionStamp,
    gradebookStamp,
  ])

  const countOf = (source: typeof activeQuery) =>
    source.data && !source.hasNextPage
      ? getFromCacheList<Classroom>(source.data.pages).length
      : undefined

  const status: WidgetStatus = currentQuery.isError
    ? 'error'
    : currentQuery.isPending
      ? 'loading'
      : 'ready'

  function handleShelfChange(next: ClassesShelf) {
    router.replace(routes.classes(next === 'archived' ? { archived: true } : undefined), {
      scroll: false,
    })
  }

  return (
    <>
      <ClassesContent
        shelf={shelf}
        onShelfChange={handleShelfChange}
        search={search}
        onSearchChange={setSearch}
        status={status}
        items={items}
        activeCount={countOf(activeQuery)}
        archivedCount={countOf(archivedQuery)}
        hasMore={Boolean(currentQuery.hasNextPage)}
        loadingMore={currentQuery.isFetchingNextPage}
        onLoadMore={() => void currentQuery.fetchNextPage()}
        onRetry={() => void currentQuery.refetch()}
        onOpenCreate={() => setDialogOpen(true)}
      />

      <ClassDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  )
}
