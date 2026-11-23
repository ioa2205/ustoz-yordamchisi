'use client'

import '@/styles/desk-classes.css'
import { toast } from '@app/ui'
import { ClassFrameChrome } from '@/surfaces/classes/frame/ClassFrameChrome'
import {
  PREVIEW_CLASSROOMS,
  PREVIEW_NEXT_EVENT,
  PREVIEW_NOW,
  PREVIEW_RECENT_LESSONS,
  PREVIEW_RECENT_RECAPS,
  PREVIEW_SUGGESTIONS,
  PREVIEW_TREND_POINTS,
  type ClassPreviewState,
} from '@/surfaces/classes/fixtures'
import { OverviewContent } from '@/surfaces/classes/overview/OverviewContent'

export function ClassPreview({ state }: { state: ClassPreviewState }) {
  const classroom = PREVIEW_CLASSROOMS[0]!
  const isNew = state === 'new-class'
  const isLoading = state === 'loading'

  return (
    <ClassFrameChrome
      classroomId={classroom.id}
      classroom={isLoading ? null : classroom}
      studentCount={isLoading ? null : isNew ? 0 : 28}
      classes={PREVIEW_CLASSROOMS}
      pathname={`/app/classes/${classroom.id}`}
      todayKey="2026-11-23"
      status={isLoading ? 'loading' : 'ready'}
      onRetry={() => {}}
      onEdit={() => toast.info('Edit class (preview)')}
      onArchiveToggle={() => toast.info('Archive toggled (preview)')}
      onDelete={() => toast.info('Delete requested (preview)')}
    >
      <OverviewContent
        classroomId={classroom.id}
        className={classroom.name}
        subject={classroom.subject}
        gradeLevel={classroom.gradeLevel}
        now={PREVIEW_NOW}
        statsLoading={isLoading}
        statsError={false}
        onRetry={() => {}}
        studentCount={isNew ? 0 : 28}
        attendance14dPct={isNew ? null : 93}
        avgGradePct={isNew ? null : 81}
        supportCount={isNew ? 0 : 2}
        nextLoading={isLoading}
        nextEvent={isNew ? null : PREVIEW_NEXT_EVENT}
        trendLoading={isLoading}
        trendPoints={isNew ? [] : PREVIEW_TREND_POINTS}
        lessonsLoading={isLoading}
        recentLessons={isNew ? [] : PREVIEW_RECENT_LESSONS}
        recentRecaps={isNew ? [] : PREVIEW_RECENT_RECAPS}
        suggestionsLoading={isLoading}
        suggestions={isNew ? [] : PREVIEW_SUGGESTIONS}
      />
    </ClassFrameChrome>
  )
}
