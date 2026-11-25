'use client'

import { RecapContent } from '@/surfaces/live/RecapContent'
import {
  FIXTURE_STUDENT_SUMMARY,
  FIXTURE_TEACHER_SUMMARY,
  type RecapPreviewState,
} from '@/surfaces/live/fixtures'

const noop = () => {}

export function RecapPreview({ state }: { state: RecapPreviewState }) {
  const pending = state === 'pending'
  const noClass = state === 'no-class'
  return (
    <RecapContent
      title="Quadratic equations"
      meta={noClass ? '23 November 2026' : '23 November 2026 · 9-A'}
      status={pending ? 'pending' : 'ready'}
      teacher={FIXTURE_TEACHER_SUMMARY}
      student={FIXTURE_STUDENT_SUMMARY}
      audioUrl={pending || noClass ? null : '#audio'}
      links={{
        lessonHref: noClass ? null : '/app/library/lessons/l1',
        journalHref: noClass ? null : '/app/classes/c1/journal?view=attendance',
        handoutHref: '/app/create?kind=handout',
      }}
      canAsk={!pending}
      onAsk={noop}
      onRetry={noop}
    />
  )
}
