'use client'

import { useTranslations } from 'next-intl'
import { ClassroomScopePicker } from '@/features/_shared/ClassroomScopePicker'
import { InterventionBoard } from './InterventionBoard'

/**
 * Top-level `/interventions` surface (Phase 7): a class-scoped wrapper around
 * the Phase-6 `InterventionBoard`. Picks a classroom, then renders its kanban
 * status flow (suggested → planned → in progress → completed → cancelled) with
 * the coral AI-suggestion panel for at-risk students.
 */
export function CrossInterventions() {
  const ts = useTranslations('students')
  return (
    <ClassroomScopePicker
      eyebrow={ts('classrooms')}
      title={ts('interventions')}
      description={ts('interventionsDescription')}
    >
      {(classroomId) => <InterventionBoard key={classroomId} classroomId={classroomId} />}
    </ClassroomScopePicker>
  )
}
