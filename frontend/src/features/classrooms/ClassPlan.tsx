'use client'

import { useTranslations } from 'next-intl'
import { AssignmentsTable } from '@/features/assignments/AssignmentsTable'
import { SyllabusTree } from '@/features/syllabus/SyllabusTree'

/**
 * The class plan in the old kit (P1): the syllabus, then its assignments,
 * stacked. The desk Plan replaces this in P8c.
 */
export function ClassPlan({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.tabs')

  return (
    <>
      <section className="ua-stack" aria-labelledby="class-plan-syllabus">
        <h2 id="class-plan-syllabus" className="ua-card-title">
          {t('syllabus')}
        </h2>
        <SyllabusTree classroomId={classroomId} />
      </section>
      <section className="ua-stack" aria-labelledby="class-plan-assignments">
        <h2 id="class-plan-assignments" className="ua-card-title">
          {t('assignments')}
        </h2>
        <AssignmentsTable classroomId={classroomId} />
      </section>
    </>
  )
}
