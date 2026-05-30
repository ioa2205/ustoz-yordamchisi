'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, Skeleton, cn } from '@app/ui'
import {
  useDashboardOverview,
  useDashboardTrends,
  useSystemHealth,
} from '../hooks'
import { Sparkline } from '../components/charts/Sparkline'

function StatCard({
  title,
  children,
  className,
}: {
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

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
          <Skeleton key={i} className="h-28 w-full" />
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
      : h.deadLetterTotal > 0 || !h.aiService.healthy
        ? 'yellow'
        : 'green'
  const healthTone =
    healthStatus === 'green'
      ? 'bg-emerald-500'
      : healthStatus === 'yellow'
        ? 'bg-amber-500'
        : 'bg-zinc-400'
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
      <StatCard title={t('overview.cards.users')}>
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-2xl font-semibold">{format.number(o.users.total)}</p>
            <p className="text-xs text-emerald-700 dark:text-emerald-500">
              +{format.number(o.users.last24h)} {t('overview.delta24h')} · +
              {format.number(o.users.last7d)} {t('overview.delta7d')}
            </p>
          </div>
          <Sparkline data={(signups.data?.points ?? []).map((p) => p.value)} />
        </div>
      </StatCard>

      <StatCard title={t('overview.cards.activity')}>
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-2xl font-semibold">{format.number(o.activeUsers.dau)}</p>
            <p className="text-xs text-muted-foreground">
              W {format.number(o.activeUsers.wau)} · M {format.number(o.activeUsers.mau)}
            </p>
          </div>
          <Sparkline data={(dauTrend.data?.points ?? []).map((p) => p.value)} />
        </div>
      </StatCard>

      <StatCard title={t('overview.cards.aiSpend')}>
        <p className="text-2xl font-semibold">
          {format.number(o.aiSpendMtdUsd, { style: 'currency', currency: 'USD' })}
        </p>
        <p className="text-xs text-muted-foreground">{t('overview.mtd')}</p>
      </StatCard>

      <StatCard title={t('overview.cards.health')}>
        <div className="flex items-center gap-2" title={healthHover}>
          <span className={cn('size-3 rounded-full', healthTone)} aria-hidden />
          <span className="text-lg font-semibold capitalize">
            {t(`overview.health.${healthStatus}`)}
          </span>
        </div>
        {h && (
          <p className="mt-1 truncate text-xs text-muted-foreground">{healthHover}</p>
        )}
      </StatCard>

      <StatCard title={t('overview.cards.errors')}>
        <p className="text-2xl font-semibold">{format.number(o.errorRate, { maximumFractionDigits: 2 })}</p>
        <p className="text-xs text-muted-foreground">
          {t('overview.p95', { ms: format.number(o.p95Ms) })}
        </p>
      </StatCard>

      <StatCard title={t('overview.cards.classrooms')}>
        <p className="text-2xl font-semibold">{format.number(o.activeClassrooms)}</p>
        <p className="text-xs text-muted-foreground">{t('overview.active')}</p>
      </StatCard>
    </div>
  )
}
