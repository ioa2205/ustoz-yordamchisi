'use client'

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef } from 'react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import type { DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import { getFromCacheList } from '@/features/_shared/format'
import { useCalendarEvents } from '@/features/calendar/hooks'
import { useClassrooms } from '@/features/classrooms/hooks'
import { useFavoriteToggle, useLibrary, type LibraryItemType } from '@/features/library/hooks'
import { kindFromLibraryType, routes } from '@/lib/routes'
import { useNow } from '@/lib/time/useNow'
import { useUiStore } from '@/stores/ui-store'
import { TodayContent as TodayContentPart } from './TodayContent'
import { localDateKey, todayWeekQueryRange, TZ_COOKIE, type TodayDraft } from './today-model'
import type { TodayHeaderInitial } from './parts/TodayHeader'
import { useAttention } from './useAttention'

interface RawLibraryRow {
  id: string
  type: LibraryItemType
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  updatedAt?: string | null
  isFavorite?: boolean
}

export interface TodayViewProps {
  firstName: string | null
  welcome?: boolean | undefined
  /** Greeting and date the server rendered in the teacher's zone, if it knew it. */
  initialHeader?: TodayHeaderInitial | null | undefined
}

const NO_EVENTS: CalendarEventItem[] = []

const TodayContent = memo(TodayContentPart)

const FALLBACK_RANGE = {
  from: '1970-01-01T00:00:00.000Z',
  to: '1970-01-02T00:00:00.000Z',
}

export function TodayView({ firstName, welcome, initialHeader }: TodayViewProps) {
  const t = useTranslations('app')
  const now = useNow()

  // Tell the server our zone, so the next visit renders the greeting up front.
  useEffect(() => {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const value = `${TZ_COOKIE}=${encodeURIComponent(zone)}`
      if (zone && !document.cookie.split('; ').includes(value)) {
        document.cookie = `${value}; path=/; max-age=31536000; samesite=lax`
      }
    } catch {
      // A browser without Intl zones keeps the client-only greeting.
    }
  }, [])
  const dayKey = now ? localDateKey(now) : null

  const range = useMemo(() => {
    if (!now) return FALLBACK_RANGE
    return todayWeekQueryRange(now)
    // Re-key once per local calendar day rather than on every 30s clock tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey])

  const calendar = useCalendarEvents(range, { enabled: Boolean(now) })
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

  const library = useLibrary()
  const favorite = useFavoriteToggle()
  const drafts = useMemo<TodayDraft[]>(() => {
    const raw = getFromCacheList<RawLibraryRow>(library.data?.pages)
    const out: TodayDraft[] = []
    for (const item of raw) {
      const kind = kindFromLibraryType(item.type)
      if (!kind) continue
      const meta = [item.subject, item.gradeLevel].filter(Boolean).join(' · ') || null
      out.push({
        id: item.id,
        kind,
        libraryType: item.type,
        title: item.title?.trim() || t(`kit.kinds.${kind}`),
        meta,
        updatedAt: item.updatedAt ?? null,
        isFavorite: Boolean(item.isFavorite),
        href: routes.doc(kind, item.id),
      })
      if (out.length >= 3) break
    }
    return out
  }, [library.data, t])

  const setCommandPaletteOpen = useUiStore((state) => state.setCommandPaletteOpen)

  // Today's queries land one by one; stable callbacks and arrays let each
  // section skip the renders that aren't about its own data (P15).
  const latest = useRef({ calendar, classroomsQuery, classroomsStatus, attention, library })
  latest.current = { calendar, classroomsQuery, classroomsStatus, attention, library }
  const onRetry = useMemo(
    () => ({
      schedule: () => void latest.current.calendar.refetch(),
      attention: () =>
        latest.current.classroomsStatus === 'error'
          ? void latest.current.classroomsQuery.refetch()
          : latest.current.attention.retry(),
      drafts: () => void latest.current.library.refetch(),
    }),
    [],
  )
  const onAsk = useCallback(
    (text: string) => setCommandPaletteOpen(true, text, 'create'),
    [setCommandPaletteOpen],
  )
  const toggleFavorite = favorite.mutate
  const onToggleFavorite = useCallback(
    (item: TodayDraft) =>
      toggleFavorite({ type: item.libraryType, itemId: item.id, current: item.isFavorite }),
    [toggleFavorite],
  )

  const scheduleStatus: WidgetStatus = now ? toStatus(calendar) : 'loading'
  const events = calendar.data?.items ?? NO_EVENTS
  const draftsStatus = toStatus(library)
  const data = useMemo(
    () => ({
      now,
      schedule: { status: scheduleStatus, events },
      classrooms: { status: classroomsStatus, items: classrooms },
      attention: { status: attention.status, students: attention.students },
      drafts: { status: draftsStatus, items: drafts },
    }),
    [now, scheduleStatus, events, classroomsStatus, classrooms, attention.status, attention.students, draftsStatus, drafts],
  )
  // Today's queries land one by one. Rendering each landing as a deferred
  // update lets React split the work into short slices instead of one long
  // task per response (P15: total blocking time).
  const shown = useDeferredValue(data)

  return (
    <TodayContent
      firstName={firstName}
      now={shown.now}
      welcome={welcome}
      initialHeader={initialHeader ?? null}
      schedule={shown.schedule}
      classrooms={shown.classrooms}
      attention={shown.attention}
      drafts={shown.drafts}
      onAsk={onAsk}
      onToggleFavorite={onToggleFavorite}
      onRetry={onRetry}
    />
  )
}

function toStatus(query: { isPending: boolean; isError: boolean }): WidgetStatus {
  if (query.isError) return 'error'
  if (query.isPending) return 'loading'
  return 'ready'
}
