'use client'

import { useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { CalendarClock, RefreshCw, TrendingUp } from 'lucide-react'
import type { RiskLevel, RiskScore } from '@app/types'
import {
  AppButton,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  cn,
} from '@app/ui'
import { Stagger, StaggerItem } from '@/lib/motion'
import { useClassroomDashboard } from './hooks'
import { useRiskScores, useRecomputeRisk } from '@/features/interventions/hooks'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { getFromCacheList } from '@/features/_shared/format'

const RISK_LEVELS: Array<{ key: RiskLevel; bar: string; dot: string }> = [
  { key: 'LOW', bar: 'bg-success', dot: 'bg-success' },
  { key: 'MEDIUM', bar: 'bg-warning', dot: 'bg-warning' },
  { key: 'HIGH', bar: 'bg-destructive/70', dot: 'bg-destructive/70' },
  { key: 'CRITICAL', bar: 'bg-destructive', dot: 'bg-destructive' },
]

export function ClassroomOverview({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.overview')
  const tt = useTranslations('classroom.assignmentType')
  const tc = useTranslations('classroom.common')
  const tRisk = useTranslations('classroom.risk.level')
  const dashboard = useClassroomDashboard(classroomId)
  const riskQuery = useRiskScores(classroomId)
  const recompute = useRecomputeRisk(classroomId)

  const risks = useMemo(
    () => getFromCacheList<RiskScore>(riskQuery.data?.pages),
    [riskQuery.data],
  )

  const riskCounts = useMemo(() => {
    const counts: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 }
    for (const r of risks) {
      const lvl = (r.level ?? r.riskLevel) as RiskLevel
      if (lvl in counts) counts[lvl] += 1
    }
    return counts
  }, [risks])
  const riskTotal = risks.length

  // Refresh risk + dashboard once the recompute job finishes.
  useEffect(() => {
    if (recompute.job?.status === 'completed') {
      recompute.refresh()
      recompute.reset()
    } else if (recompute.job?.status === 'failed') {
      recompute.reset()
    }
  }, [recompute.job?.status, recompute])

  if (dashboard.isLoading) return <div className="pt-4"><LoadingState /></div>
  if (dashboard.isError)
    return (
      <div className="pt-4">
        <ErrorState title={tc('loadFailed')} onRetry={() => dashboard.refetch()} />
      </div>
    )

  const data = dashboard.data
  const busy =
    recompute.isPending ||
    recompute.job?.status === 'active' ||
    recompute.job?.status === 'queued'

  return (
    <Stagger className="space-y-4 pt-4" stagger={0.06}>
      {/* Risk distribution + recompute */}
      <StaggerItem>
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="flex size-7 items-center justify-center rounded-md bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
                <TrendingUp className="size-4" />
              </span>
              {t('riskDistribution')}
            </CardTitle>
            <AppButton variant="outline" size="sm" onClick={() => recompute.recompute()} disabled={busy}>
              <RefreshCw className={cn('mr-1.5 h-4 w-4', busy && 'animate-spin')} />
              {busy ? t('recomputing') : t('recompute')}
            </AppButton>
          </CardHeader>
          <CardContent>
            {riskTotal === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">{t('noRiskData')}</p>
            ) : (
              <div className="space-y-3">
                <div
                  className="flex h-2.5 overflow-hidden rounded-full bg-secondary"
                  role="img"
                  aria-label={RISK_LEVELS.map((l) => `${tRisk(l.key)}: ${riskCounts[l.key]}`).join(', ')}
                >
                  {RISK_LEVELS.map((l) =>
                    riskCounts[l.key] > 0 ? (
                      <div
                        key={l.key}
                        className={l.bar}
                        style={{ width: `${(riskCounts[l.key] / riskTotal) * 100}%` }}
                      />
                    ) : null,
                  )}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                  {RISK_LEVELS.map((l) => (
                    <span key={l.key} className="inline-flex items-center gap-2 text-xs">
                      <span className={cn('size-2.5 rounded-full', l.dot)} aria-hidden="true" />
                      <span className="text-muted-foreground">{tRisk(l.key)}</span>
                      <span className="font-medium tabular-nums">{riskCounts[l.key]}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t('recentActivity')}</CardTitle>
            </CardHeader>
            <CardContent className="pt-1">
              {data?.recentRiskScoreDeltas?.length ? (
                <ul className="-mx-2 divide-y divide-border">
                  {data.recentRiskScoreDeltas.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-2 px-2 py-2.5"
                    >
                      <span className="truncate text-sm">{r.studentName ?? r.studentId}</span>
                      <RiskScoreBadge score={r} size="sm" />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={<TrendingUp className="size-5" />}
                  title={t('noActivity')}
                  className="border-0 bg-transparent px-2 py-8"
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t('upcoming')}</CardTitle>
            </CardHeader>
            <CardContent className="pt-1">
              {data?.lastAssignments?.length ? (
                <ul className="-mx-2 divide-y divide-border">
                  {data.lastAssignments.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-2 px-2 py-2.5"
                    >
                      <span className="truncate text-sm">{a.title}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="outline" className="font-normal">
                          {tt(a.type)}
                        </Badge>
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          {a.maxScore}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={<CalendarClock className="size-5" />}
                  title={t('noAssignments')}
                  className="border-0 bg-transparent px-2 py-8"
                />
              )}
            </CardContent>
          </Card>
        </div>
      </StaggerItem>
    </Stagger>
  )
}
