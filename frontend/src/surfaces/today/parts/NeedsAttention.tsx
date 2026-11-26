'use client'

import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { AttentionStudent, WidgetStatus } from '@/components/dashboard/model'
import { Faces } from '@/components/desk/Avatar'
import { Card, CardHead } from '@/components/desk/Card'
import { LoadingRows } from '@/components/desk/Loading'
import { Empty, Problem } from '@/components/desk/States'
import { groupAttention } from '../today-model'

export interface NeedsAttentionProps {
  status: WidgetStatus
  students: AttentionStudent[]
  onRetry: () => void
}

function formatSingleReason(
  t: ReturnType<typeof useTranslations<'app'>>,
  student: AttentionStudent,
): string {
  const r = student.reason
  if (!r) return t('today.attention.oneWork', { name: student.name })
  switch (r.kind) {
    case 'grades':
      return t('today.attention.oneGrades', { name: student.name })
    case 'missing':
      return t('today.attention.oneMissing', { name: student.name, count: r.count })
    case 'attendance':
      return t('today.attention.oneAttendance', { name: student.name, rate: r.rate })
    default:
      return t('today.attention.oneWork', { name: student.name })
  }
}

export function NeedsAttention({ status, students, onRetry }: NeedsAttentionProps) {
  const t = useTranslations('app')
  const groups = groupAttention(students, 3)

  return (
    <Card as="section">
      <CardHead title={t('today.attention.title')} />

      {status === 'loading' ? (
        <LoadingRows rows={2} label={t('states.loading')} />
      ) : status === 'error' ? (
        <Problem
          title={t('today.attention.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      ) : groups.length === 0 ? (
        <Empty
          tone="ok"
          icon={<CheckCircle2 size={22} strokeWidth={1.75} aria-hidden="true" />}
          title={t('today.attention.emptyTitle')}
          body={t('today.attention.emptyBody')}
        />
      ) : (
        <ul className="yd-today-attn-list">
          {groups.map((group) => {
            const single = group.students.length === 1 ? group.students[0] : null
            const summary = single
              ? formatSingleReason(t, single)
              : group.classroomName
                ? t('today.attention.manyStudents', {
                    count: group.students.length,
                    className: group.classroomName,
                  })
                : t('today.attention.manyStudentsAnon', { count: group.students.length })

            return (
              <li key={group.id}>
                <Link href={group.href} prefetch={false} className="yd-today-attn-item">
                  <Faces names={group.students.map((s) => s.name)} max={4} size="sm" />
                  <span className="yd-today-attn-text">{summary}</span>
                  <span className="yd-today-attn-dot" title={t('today.attention.noticed')} aria-label={t('today.attention.noticed')} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
