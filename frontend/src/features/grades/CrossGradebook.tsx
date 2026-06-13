'use client'

import { useTranslations } from 'next-intl'
import { ClassroomScopePicker } from '@/features/_shared/ClassroomScopePicker'
import { GradebookGrid } from './GradebookGrid'

/**
 * Top-level `/gradebook` surface (Phase 7): a class-scoped wrapper around the
 * Phase-6 `GradebookGrid`. Picks a classroom, then renders its gradebook
 * verbatim — same dense calm matrix, keyboard editing, and mobile cards.
 */
export function CrossGradebook() {
  const ts = useTranslations('students')
  return (
    <ClassroomScopePicker
      eyebrow={ts('classrooms')}
      title={ts('gradebook')}
      description={ts('gradebookDescription')}
    >
      {(classroomId) => <GradebookGrid key={classroomId} classroomId={classroomId} />}
    </ClassroomScopePicker>
  )
}
