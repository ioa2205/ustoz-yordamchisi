'use client'

import '@/styles/desk-classes.css'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { ScribeSession } from '@app/types'
import { getFromCacheList } from '@/features/_shared/format'
import { useMonthlyAttendance } from '@/features/attendance/hooks'
import {
  isFlagged,
  latestPerStudent,
  riskDigestQuery,
  useUpcomingLessons,
} from '@/features/classrooms/class-pulse'
import { useClassroom, useClassroomDashboard } from '@/features/classrooms/hooks'
import { flattenGradebook, useGradebook } from '@/features/grades/hooks'
import { useInterventions } from '@/features/interventions/hooks'
import { useLessons } from '@/features/lessons/hooks'
import { useScribeSessions } from '@/features/scribe/hooks'
import { useNow } from '@/lib/time/useNow'
import { attendanceRateLast14Days, gradebookTrend } from '../classes-model'
import { OverviewContent } from './OverviewContent'
import type { OverviewLessonItem, OverviewRecapItem } from './parts/RecentLessons'

interface RawLessonRow {
  id: string
  title?: string | null
  updatedAt?: string | null
  reviewedAt?: string | null
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function OverviewView({ classroomId }: { classroomId: string }) {
  const t = useTranslations('app')
  const now = useNow()

  const classroom = useClassroom(classroomId)
  const dashboard = useClassroomDashboard(classroomId)
  const risk = useQuery(riskDigestQuery(classroomId))
  const gradebook = useGradebook(classroomId)
  const upcoming = useUpcomingLessons()
  const lessonsQuery = useLessons({ classroomId })
  const interventions = useInterventions(classroomId)
  const scribe = useScribeSessions({ limit: 8 })

  const currentMonth = now ? monthKey(now) : ''
  const previousMonth = useMemo(() => {
    if (!now || now.getDate() > 14) return null
    return monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  }, [now])

  const monthCurrent = useMonthlyAttendance(now ? classroomId : undefined, currentMonth)
  const monthPrevious = useMonthlyAttendance(
    previousMonth ? classroomId : undefined,
    previousMonth ?? '',
  )

  const attendance14dPct = useMemo(() => {
    if (!now) return null
    const merged = {
      ...(monthPrevious.data ?? {}),
      ...(monthCurrent.data ?? {}),
    }
    return attendanceRateLast14Days(merged, now)
  }, [now, monthCurrent.data, monthPrevious.data])

  const trendPoints = useMemo(() => {
    const { assignments, grades } = flattenGradebook(gradebook.data?.pages)
    return gradebookTrend(assignments, grades)
  }, [gradebook.data])

  const flaggedCount = useMemo(
    () => latestPerStudent(risk.data?.items ?? []).filter(isFlagged).length,
    [risk.data],
  )

  const suggestions = useMemo(
    () => (interventions.data ?? []).filter((plan) => plan.status === 'SUGGESTED'),
    [interventions.data],
  )

  const recentLessons = useMemo<OverviewLessonItem[]>(() => {
    const raw = getFromCacheList<RawLessonRow>(lessonsQuery.data?.pages)
    return raw.slice(0, 5).map((item) => ({
      id: item.id,
      title: item.title?.trim() || t('kit.kinds.lesson'),
      updatedAt: item.updatedAt ?? null,
      isDraft: item.reviewedAt === null,
    }))
  }, [lessonsQuery.data, t])

  const recentRecaps = useMemo<OverviewRecapItem[]>(() => {
    const pages = scribe.data?.pages ?? []
    const all: ScribeSession[] = pages.flatMap((page) => page.items)
    return all
      .filter((session) => session.classroomId === classroomId && session.status === 'COMPLETED')
      .slice(0, 3)
      .map((session) => ({
        id: session.id,
        title: session.title?.trim() || t('classes.overview.recentRecapLabel'),
        startedAt: session.startedAt,
        durationMin:
          typeof session.durationSec === 'number' && session.durationSec > 0
            ? Math.max(1, Math.round(session.durationSec / 60))
            : null,
      }))
  }, [scribe.data, classroomId, t])

  const avg = dashboard.data?.avgGrade
  const avgGradePct =
    avg !== null && avg !== undefined && Number.isFinite(avg) ? Math.round(avg) : null

  return (
    <OverviewContent
      classroomId={classroomId}
      className={classroom.data?.name ?? ''}
      subject={classroom.data?.subject}
      gradeLevel={classroom.data?.gradeLevel}
      now={now}
      statsLoading={dashboard.isLoading}
      statsError={dashboard.isError}
      onRetry={() => void dashboard.refetch()}
      studentCount={dashboard.data?.studentCount ?? classroom.data?.studentCount ?? 0}
      attendance14dPct={attendance14dPct}
      avgGradePct={avgGradePct}
      supportCount={Math.max(flaggedCount, suggestions.length)}
      nextLoading={upcoming.status === 'loading'}
      nextEvent={upcoming.byClass.get(classroomId) ?? null}
      trendLoading={gradebook.isLoading}
      trendPoints={trendPoints}
      lessonsLoading={lessonsQuery.isLoading}
      recentLessons={recentLessons}
      recentRecaps={recentRecaps}
      suggestionsLoading={interventions.isLoading}
      suggestions={suggestions}
    />
  )
}
