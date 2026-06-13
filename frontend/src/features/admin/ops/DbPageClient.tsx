'use client'

import { useFormatter, useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@app/ui'
import { useDbConnections, useSlowQueries } from '../hooks'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { StatTile } from '../components/StatTile'
import { LivePill } from '../components/LivePill'

export function DbPageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const slow = useSlowQueries(20)
  const conns = useDbConnections()

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader
          eyebrow={t('navGroups.infra')}
          title={t('ops.dbTitle')}
          actions={<LivePill />}
        />
      </Reveal>

      {/* Connections — at-a-glance, then a by-state breakdown. */}
      {conns.isLoading ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label={t('ops.totalConnections')}
            value={format.number(conns.data?.total ?? 0)}
            tone="accent"
          />
          {Object.entries(conns.data?.byState ?? {})
            .slice(0, 3)
            .map(([state, count]) => (
              <StatTile key={state} label={state} value={format.number(count)} />
            ))}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('ops.slowQueries')}</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {slow.isLoading ? (
            <Skeleton className="mx-6 h-48 w-[calc(100%-3rem)]" />
          ) : !slow.data?.available ? (
            <p className="px-6 text-sm text-muted-foreground">{t('ops.pgStatUnavailable')}</p>
          ) : slow.data.queries.length === 0 ? (
            <p className="px-6 py-6 text-center text-sm text-muted-foreground">{t('ops.noSlowQueries')}</p>
          ) : (
            // Horizontal scroll on narrow viewports; the numeric columns keep
            // their width and the query column flexes.
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="sticky top-0 z-10 bg-card px-6 py-2.5 text-left text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      {t('ops.query')}
                    </th>
                    {[t('ops.meanMs'), t('ops.calls'), t('ops.totalMs')].map((h) => (
                      <th
                        key={h}
                        className="sticky top-0 z-10 whitespace-nowrap bg-card px-3 py-2.5 text-right text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slow.data.queries.map((q, i) => (
                    <tr key={i} className="border-b border-border hover:bg-secondary/40">
                      <td className="max-w-md truncate px-6 py-2 font-mono text-xs" title={q.query}>
                        {q.query}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {format.number(q.meanExecMs, { maximumFractionDigits: 1 })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {format.number(q.calls)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {format.number(q.totalExecMs, { maximumFractionDigits: 0 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
