'use client'

import { useMemo } from 'react'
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
import { TodayContent } from './TodayContent'
import { localDateKey, todayWeekQueryRange, type TodayDraft } from './today-model'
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
}

const FALLBACK_RANGE = {
  from: '1970-01-01T00:00:00.000Z',
  to: '1970-01-02T00:00:00.000Z',
}

export function TodayView({ firstName, welcome }: TodayViewProps) {
  const t = useTranslations('app')
  const now = useNow()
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

  return (
    <TodayContent
      firstName={firstName}
      now={now}
      welcome={welcome}
      schedule={{
        status: now ? toStatus(calendar) : 'loading',
        events: calendar.data?.items ?? [],
      }}
      classrooms={{
        status: classroomsStatus,
        items: classrooms,
      }}
      attention={{
        status: attention.status,
        students: attention.students,
      }}
      drafts={{
        status: toStatus(library),
        items: drafts,
      }}
      onAsk={(text) => setCommandPaletteOpen(true, text, 'create')}
      onToggleFavorite={(item) =>
        favorite.mutate({
          type: item.libraryType,
          itemId: item.id,
          current: item.isFavorite,
        })
      }
      onRetry={{
        schedule: () => void calendar.refetch(),
        attention: () =>
          classroomsStatus === 'error' ? void classroomsQuery.refetch() : attention.retry(),
        drafts: () => void library.refetch(),
      }}
    />
  )
}

function toStatus(query: { isPending: boolean; isError: boolean }): WidgetStatus {
  if (query.isError) return 'error'
  if (query.isPending) return 'loading'
  return 'ready'
}
