'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { PageContainer, PageHeader, cn } from '@app/ui'
import { useClassroom } from './hooks'

const TABS = [
  { seg: '', key: 'overview' },
  { seg: 'roster', key: 'roster' },
  { seg: 'syllabus', key: 'syllabus' },
  { seg: 'assignments', key: 'assignments' },
  { seg: 'gradebook', key: 'gradebook' },
  { seg: 'attendance', key: 'attendance' },
  { seg: 'interventions', key: 'interventions' },
  { seg: 'notes', key: 'notes' },
] as const

export function ClassroomWorkspace({
  classroomId,
  children,
}: {
  classroomId: string
  children: ReactNode
}) {
  const t = useTranslations('classroom.tabs')
  const pathname = usePathname()
  const { data: classroom } = useClassroom(classroomId)
  const base = `/classrooms/${classroomId}`
  const subtitle = classroom
    ? [classroom.subject, classroom.gradeLevel, classroom.academicYear]
        .filter(Boolean)
        .join(' · ')
    : ''

  return (
    <PageContainer>
      <PageHeader title={classroom?.name ?? '…'} description={subtitle} />

      <nav className="-mt-2 flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => {
          const href = tab.seg ? `${base}/${tab.seg}` : base
          const active = tab.seg ? pathname.startsWith(href) : pathname === base
          return (
            <Link
              key={tab.key}
              href={href}
              className={cn(
                'whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t(tab.key)}
            </Link>
          )
        })}
      </nav>

      <div>{children}</div>
    </PageContainer>
  )
}
