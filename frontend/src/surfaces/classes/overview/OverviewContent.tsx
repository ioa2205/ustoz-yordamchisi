'use client'

import { useTranslations } from 'next-intl'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { Intervention } from '@app/types'
import { Card, Problem } from '@/components/desk'
import type { TrendPoint } from '../classes-model'
import { MarksTrend } from './parts/MarksTrend'
import { NextLesson } from './parts/NextLesson'
import {
  RecentLessons,
  type OverviewLessonItem,
  type OverviewRecapItem,
} from './parts/RecentLessons'
import { OverviewStatRow } from './parts/StatRow'
import { Suggestions } from './parts/Suggestions'

export interface OverviewContentProps {
  classroomId: string
  className: string
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  now: Date | null
  statsLoading: boolean
  statsError: boolean
  onRetry: () => void
  studentCount: number
  attendance14dPct: number | null
  avgGradePct: number | null
  supportCount: number
  nextLoading: boolean
  nextEvent: CalendarEventItem | null
  trendLoading: boolean
  trendPoints: TrendPoint[]
  lessonsLoading: boolean
  recentLessons: OverviewLessonItem[]
  recentRecaps: OverviewRecapItem[]
  suggestionsLoading: boolean
  suggestions: Intervention[]
}

export function OverviewContent({
  classroomId,
  className,
  subject,
  gradeLevel,
  now,
  statsLoading,
  statsError,
  onRetry,
  studentCount,
  attendance14dPct,
  avgGradePct,
  supportCount,
  nextLoading,
  nextEvent,
  trendLoading,
  trendPoints,
  lessonsLoading,
  recentLessons,
  recentRecaps,
  suggestionsLoading,
  suggestions,
}: OverviewContentProps) {
  const t = useTranslations('app')

  if (statsError) {
    return (
      <Card>
        <Problem
          title={t('classes.overview.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  }

  return (
    <>
      <OverviewStatRow
        loading={statsLoading}
        studentCount={studentCount}
        attendance14dPct={attendance14dPct}
        avgGradePct={avgGradePct}
        supportCount={supportCount}
      />

      <div className="yd-overview-grid">
        <div className="yd-overview-main">
          <NextLesson
            classroomId={classroomId}
            className={className}
            subject={subject}
            gradeLevel={gradeLevel}
            loading={nextLoading}
            now={now}
            event={nextEvent}
          />
          <MarksTrend
            classroomId={classroomId}
            loading={trendLoading}
            points={trendPoints}
          />
        </div>

        <div className="yd-overview-aside">
          <Suggestions
            classroomId={classroomId}
            loading={suggestionsLoading}
            items={suggestions}
          />
          <RecentLessons
            classroomId={classroomId}
            subject={subject}
            gradeLevel={gradeLevel}
            loading={lessonsLoading}
            lessons={recentLessons}
            recaps={recentRecaps}
          />
        </div>
      </div>
    </>
  )
}
