'use client'

import { useTranslations } from 'next-intl'
import { ClassroomScopePicker } from '@/features/_shared/ClassroomScopePicker'
import { GradebookGrid } from './GradebookGrid'

/** `/gradebook` (concept 24): pick a class, then its grades. */
export function CrossGradebook() {
  const ts = useTranslations('students')
  return (
    <ClassroomScopePicker
      eyebrow={ts('gradebookEyebrow')}
      title={ts('gradebookTitle')}
      description={ts('gradebookDescription')}
    >
      {(classroomId) => <GradebookGrid key={classroomId} classroomId={classroomId} />}
    </ClassroomScopePicker>
  )
}
