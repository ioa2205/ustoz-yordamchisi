'use client'

import { useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@app/ui'
import { useDashboardTrends } from '../hooks'
import { AreaChart } from '../components/charts/AreaChart'
import type { TrendMetric } from '../api/types'

const METRICS: TrendMetric[] = ['dau', 'signups', 'aiCostUsd', 'errors']
const RANGES = ['7d', '30d', '90d'] as const

export function TrendsChart() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [metric, setMetric] = useState<TrendMetric>('dau')
  const [range, setRange] = useState<(typeof RANGES)[number]>('30d')

  const trends = useDashboardTrends({ metric, range })

  const formatValue = (v: number) =>
    metric === 'aiCostUsd'
      ? format.number(v, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
      : format.number(Math.round(v))

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{t('overview.trends')}</CardTitle>
        <div className="flex gap-2">
          <Select value={metric} onValueChange={(v) => setMetric(v as TrendMetric)}>
            <SelectTrigger className="h-8 w-36" aria-label={t('overview.metricLabel')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METRICS.map((m) => (
                <SelectItem key={m} value={m}>
                  {t(`overview.metrics.${m}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={range} onValueChange={(v) => setRange(v as (typeof RANGES)[number])}>
            <SelectTrigger className="h-8 w-20" aria-label={t('overview.rangeLabel')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {trends.isLoading || !trends.data ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <AreaChart
            points={trends.data.points}
            formatValue={formatValue}
            ariaLabel={t('overview.trends')}
          />
        )}
      </CardContent>
    </Card>
  )
}
