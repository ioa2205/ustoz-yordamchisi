'use client'

import { useTranslations } from 'next-intl'
import { StatRow as KitStatRow } from '@/components/desk'

export interface OverviewStatRowProps {
  loading: boolean
  studentCount: number
  attendance14dPct: number | null
  avgGradePct: number | null
  supportCount: number
}

export function OverviewStatRow({
  loading,
  studentCount,
  attendance14dPct,
  avgGradePct,
  supportCount,
}: OverviewStatRowProps) {
  const t = useTranslations('app')

  return (
    <KitStatRow
      loading={loading}
      items={[
        {
          key: 'students',
          label: t('classes.overview.statStudents'),
          value: studentCount,
        },
        {
          key: 'attendance',
          label: t('classes.overview.statAttendance'),
          value: attendance14dPct !== null ? attendance14dPct : '—',
          ...(attendance14dPct !== null ? { unit: '%' } : {}),
        },
        {
          key: 'average',
          label: t('classes.overview.statAverage'),
          value: avgGradePct !== null ? avgGradePct : '—',
          ...(avgGradePct !== null ? { unit: '%' } : {}),
        },
        {
          key: 'support',
          label: t('classes.overview.statSupport'),
          value: supportCount,
          ...(supportCount > 0 ? { tone: 'amber' as const } : {}),
        },
      ]}
    />
  )
}
