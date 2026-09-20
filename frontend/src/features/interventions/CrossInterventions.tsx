'use client'

import { useTranslations } from 'next-intl'
import { ClassroomScopePicker } from '@/features/_shared/ClassroomScopePicker'
import { InterventionBoard } from './InterventionBoard'

/** `/interventions` (concept 25): pick a class, then who in it needs help. */
export function CrossInterventions() {
  const ts = useTranslations('students')
  return (
    <ClassroomScopePicker
      eyebrow={ts('interventionsEyebrow')}
      title={ts('interventionsTitle')}
      description={ts('interventionsDescription')}
    >
      {(classroomId) => <InterventionBoard key={classroomId} classroomId={classroomId} />}
    </ClassroomScopePicker>
  )
}
