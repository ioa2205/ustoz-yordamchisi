'use client'

import { useFormatter, useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@app/ui'
import { useDbConnections, useSlowQueries } from '../hooks'

export function DbPageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const slow = useSlowQueries(20)
  const conns = useDbConnections()

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t('ops.dbTitle')}</h1>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('ops.slowQueries')}</CardTitle>
        </CardHeader>
        <CardContent>
          {slow.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : !slow.data?.available ? (
            <p className="text-sm text-muted-foreground">{t('ops.pgStatUnavailable')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('ops.query')}</TableHead>
                  <TableHead className="text-right">{t('ops.meanMs')}</TableHead>
                  <TableHead className="text-right">{t('ops.calls')}</TableHead>
                  <TableHead className="text-right">{t('ops.totalMs')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slow.data.queries.map((q, i) => (
                  <TableRow key={i}>
                    <TableCell className="max-w-md truncate font-mono text-xs">{q.query}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {format.number(q.meanExecMs, { maximumFractionDigits: 1 })}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{format.number(q.calls)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {format.number(q.totalExecMs, { maximumFractionDigits: 0 })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('ops.connections')}</CardTitle>
        </CardHeader>
        <CardContent>
          {conns.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <div className="space-y-2">
              <p className="text-sm">
                {t('ops.totalConnections')}:{' '}
                <span className="font-semibold">{conns.data?.total ?? 0}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(conns.data?.byState ?? {}).map(([state, count]) => (
                  <span key={state} className="rounded border px-2 py-1 text-xs">
                    {state}: <span className="font-medium">{count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
