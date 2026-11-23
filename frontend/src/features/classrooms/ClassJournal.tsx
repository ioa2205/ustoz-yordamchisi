'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AttendanceBoard } from '@/features/attendance/AttendanceBoard'
import { GradebookGrid } from '@/features/grades/GradebookGrid'
import { routes, type JournalView } from '@/lib/routes'

const VIEWS: readonly JournalView[] = ['attendance', 'marks']

/**
 * The class register in the old kit (P1): two modes under one tab, picked by
 * `?view=attendance|marks`. The desk Journal replaces this in P8b.
 */
export function ClassJournal({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.tabs')
  const params = useSearchParams()
  const raw = params.get('view')
  const view: JournalView = VIEWS.find((v) => v === raw) ?? 'attendance'

  return (
    <>
      <nav className="ua-rtabs" aria-label={t('journal')}>
        {VIEWS.map((v) => (
          <Link
            key={v}
            href={routes.classJournal(classroomId, { view: v })}
            aria-current={v === view ? 'page' : undefined}
            scroll={false}
          >
            {t(v === 'attendance' ? 'attendance' : 'marks')}
          </Link>
        ))}
      </nav>
      {view === 'marks' ? (
        <GradebookGrid classroomId={classroomId} />
      ) : (
        <AttendanceBoard classroomId={classroomId} />
      )}
    </>
  )
}
