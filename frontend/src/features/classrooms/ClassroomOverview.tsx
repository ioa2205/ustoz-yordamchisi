'use client'

import { useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw } from 'lucide-react'
import type { RiskScore } from '@app/types'
import {
  AppButton,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
} from '@app/ui'
import { useClassroomDashboard } from './hooks'
import { useRiskScores, useRecomputeRisk } from '@/features/interventions/hooks'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { getFromCacheList } from '@/features/_shared/format'

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  )
}

export function ClassroomOverview({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.overview')
  const tt = useTranslations('classroom.assignmentType')
  const tc = useTranslations('classroom.common')
  const dashboard = useClassroomDashboard(classroomId)
  const riskQuery = useRiskScores(classroomId)
  const recompute = useRecomputeRisk(classroomId)

  const risks = useMemo(
    () => getFromCacheList<RiskScore>(riskQuery.data?.pages),
    [riskQuery.data],
  )
  const atRisk = risks.filter((r) => r.level === 'HIGH' || r.level === 'CRITICAL').length

  // Refresh risk + dashboard once the recompute job finishes.
  useEffect(() => {
    if (recompute.job?.status === 'completed') {
      recompute.refresh()
      recompute.reset()
    } else if (recompute.job?.status === 'failed') {
      recompute.reset()
    }
  }, [recompute.job?.status, recompute])

  if (dashboard.isLoading) return <LoadingState />
  if (dashboard.isError)
    return <ErrorState title={tc('loadFailed')} onRetry={() => dashboard.refetch()} />

  const data = dashboard.data
  const busy = recompute.isPending || recompute.job?.status === 'active' || recompute.job?.status === 'queued'

  return (
    <div className="space-y-6 pt-4">
      <div className="flex justify-end">
        <AppButton variant="outline" onClick={() => recompute.recompute()} disabled={busy}>
          <RefreshCw className={`mr-1.5 h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          {busy ? t('recomputing') : t('recompute')}
        </AppButton>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label={t('students')} value={data?.studentCount ?? 0} />
        <Kpi
          label={t('avgGrade')}
          value={data?.avgGrade !== null && data?.avgGrade !== undefined ? `${data.avgGrade}%` : '—'}
        />
        <Kpi label={t('atRisk')} value={atRisk} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('recentActivity')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data?.recentRiskScoreDeltas?.length ? (
              data.recentRiskScoreDeltas.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm">{r.studentName ?? r.studentId}</span>
                  <RiskScoreBadge score={r} size="sm" />
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">{t('noActivity')}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('upcoming')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data?.lastAssignments?.length ? (
              data.lastAssignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm">{a.title}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline">{tt(a.type)}</Badge>
                    <span className="text-xs text-muted-foreground tabular-nums">{a.maxScore}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">{t('noAssignments')}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
