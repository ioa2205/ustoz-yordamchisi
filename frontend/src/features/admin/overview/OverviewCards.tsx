'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { Skeleton, cn } from '@app/ui'
import {
  useDashboardOverview,
  useDashboardTrends,
  useSystemHealth,
} from '../hooks'
import { StatTile, type StatTone } from '../components/StatTile'
import { Sparkline } from '../components/charts/Sparkline'

export function OverviewCards() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const overview = useDashboardOverview()
  const health = useSystemHealth()
  const signups = useDashboardTrends({ metric: 'signups', range: '30d' })
  const dauTrend = useDashboardTrends({ metric: 'dau', range: '30d' })

  if (overview.isLoading || !overview.data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
    )
  }

  const o = overview.data
  const h = health.data
  const healthStatus = !h
    ? 'unknown'
    : h.aiService.healthy && h.deadLetterTotal === 0
      ? 'green'
      : 'yellow'
  const healthTone: StatTone =
    healthStatus === 'green' ? 'success' : healthStatus === 'yellow' ? 'warning' : 'default'
  const healthDot =
    healthStatus === 'green'
      ? 'bg-success'
      : healthStatus === 'yellow'
        ? 'bg-warning'
        : 'bg-muted-foreground/50'
  const healthHover = h
    ? [
        `AI: ${h.aiService.healthy ? 'healthy' : h.aiService.detail}`,
        `Dead-letter: ${h.deadLetterTotal}`,
        `Redis: ${h.redis.usedMemory}`,
        `Postgres conns: ${h.postgres.connections}`,
      ].join(' · ')
    : ''

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <StatTile
        label={t('overview.cards.users')}
        value={format.number(o.users.total)}
        hint={
          <span className="text-success">
            +{format.number(o.users.last24h)} {t('overview.delta24h')} · +
            {format.number(o.users.last7d)} {t('overview.delta7d')}
          </span>
        }
        trailing={<Sparkline data={(signups.data?.points ?? []).map((p) => p.value)} />}
      />

      <StatTile
        label={t('overview.cards.activity')}
        value={format.number(o.activeUsers.dau)}
        hint={`W ${format.number(o.activeUsers.wau)} · M ${format.number(o.activeUsers.mau)}`}
        trailing={<Sparkline data={(dauTrend.data?.points ?? []).map((p) => p.value)} />}
      />

      <StatTile
        label={t('overview.cards.aiSpend')}
        value={format.number(o.aiSpendMtdUsd, { style: 'currency', currency: 'USD' })}
        hint={t('overview.mtd')}
      />

      <StatTile
        label={t('overview.cards.health')}
        tone={healthTone}
        value={
          <span className="flex items-center gap-2 text-[1.4rem]">
            <span className={cn('size-2.5 rounded-full', healthDot)} aria-hidden />
            {t(`overview.health.${healthStatus}`)}
          </span>
        }
        hint={h ? <span className="block truncate" title={healthHover}>{healthHover}</span> : undefined}
      />

      <StatTile
        label={t('overview.cards.errors')}
        tone={o.errorRate > 1 ? 'warning' : 'default'}
        value={format.number(o.errorRate, { maximumFractionDigits: 2 })}
        hint={t('overview.p95', { ms: format.number(o.p95Ms) })}
      />

      <StatTile
        label={t('overview.cards.classrooms')}
        value={format.number(o.activeClassrooms)}
        hint={t('overview.active')}
      />
    </div>
  )
}
