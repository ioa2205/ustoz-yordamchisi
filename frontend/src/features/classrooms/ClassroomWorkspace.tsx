'use client'

import { useMemo, type ComponentType, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, GraduationCap, Users } from 'lucide-react'
import type { RiskScore } from '@app/types'
import { PageContainer, PageHeader, Skeleton, cn } from '@app/ui'
import { Reveal } from '@/lib/motion'
import { useClassroom, useClassroomDashboard } from './hooks'
import { useRiskScores } from '@/features/interventions/hooks'
import { getFromCacheList } from '@/features/_shared/format'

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

const STAT_TONES = {
  accent: 'bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200',
  tertiary: 'bg-tertiary-100 text-tertiary-700 dark:bg-tertiary-900/40 dark:text-tertiary-200',
  warning: 'bg-warning/15 text-warning-foreground dark:bg-warning/15 dark:text-warning',
  neutral: 'bg-secondary text-muted-foreground',
} as const

export function ClassroomWorkspace({
  classroomId,
  children,
}: {
  classroomId: string
  children: ReactNode
}) {
  const t = useTranslations('classroom.tabs')
  const tl = useTranslations('classroom.list')
  const to = useTranslations('classroom.overview')
  const pathname = usePathname()
  const { data: classroom } = useClassroom(classroomId)
  const dashboard = useClassroomDashboard(classroomId)
  const riskQuery = useRiskScores(classroomId)
  const base = `/classrooms/${classroomId}`

  const subtitle = classroom
    ? [classroom.subject, classroom.gradeLevel, classroom.academicYear]
        .filter(Boolean)
        .join(' · ')
    : ''

  const atRisk = useMemo(
    () =>
      getFromCacheList<RiskScore>(riskQuery.data?.pages).filter(
        (r) => r.level === 'HIGH' || r.level === 'CRITICAL',
      ).length,
    [riskQuery.data],
  )

  const avg = dashboard.data?.avgGrade
  const stats: Array<{
    icon: ComponentType<{ className?: string }>
    label: string
    value: string | number
    tone: keyof typeof STAT_TONES
  }> = [
    {
      icon: Users,
      label: to('students'),
      value: dashboard.data?.studentCount ?? 0,
      tone: 'accent',
    },
    {
      icon: GraduationCap,
      label: to('avgGrade'),
      value: avg !== null && avg !== undefined ? `${avg}%` : '—',
      tone: 'tertiary',
    },
    {
      icon: AlertTriangle,
      label: to('atRisk'),
      value: atRisk,
      tone: atRisk > 0 ? 'warning' : 'neutral',
    },
  ]

  return (
    <PageContainer>
      <Reveal as="section" className="space-y-5">
        <PageHeader eyebrow={tl('title')} title={classroom?.name ?? '…'} description={subtitle} />
        <div className="grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
          {stats.map((s) => (
            <QuickStat
              key={s.label}
              icon={s.icon}
              label={s.label}
              value={s.value}
              tone={s.tone}
              loading={dashboard.isLoading}
            />
          ))}
        </div>
      </Reveal>

      <nav
        aria-label={tl('title')}
        className="-mb-2 flex gap-1 overflow-x-auto border-b border-border"
      >
        {TABS.map((tab) => {
          const href = tab.seg ? `${base}/${tab.seg}` : base
          const active = tab.seg ? pathname.startsWith(href) : pathname === base
          return (
            <Link
              key={tab.key}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative -mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium outline-none transition-colors focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'border-accent text-foreground'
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

function QuickStat({
  icon: Icon,
  label,
  value,
  tone,
  loading,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: string | number
  tone: keyof typeof STAT_TONES
  loading: boolean
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 sm:px-3.5 sm:py-3">
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-md',
          STAT_TONES[tone],
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        {loading ? (
          <Skeleton className="h-6 w-10" />
        ) : (
          <div className="font-display text-xl font-medium leading-none tracking-[-0.01em] tabular-nums">
            {value}
          </div>
        )}
        <div className="mt-1 text-xs leading-tight text-muted-foreground">{label}</div>
      </div>
    </div>
  )
}
