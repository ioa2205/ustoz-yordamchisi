'use client'

import { useMemo } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, ScrollArea, cn } from '@app/ui'
import { useAnomalies } from '../hooks'
import { useAdminSocket } from '../realtime/use-admin-socket'

interface FeedItem {
  id: string
  at: string
  kind: string
  severity: string
  detail?: string
}

function severityTone(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'bg-destructive'
    case 'high':
      return 'bg-warning'
    case 'medium':
      return 'bg-warning/60'
    default:
      return 'bg-muted-foreground/40'
  }
}

/** Live anomalies: seeded from the REST snapshot, then prepended in real time. */
export function AnomaliesFeed() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const snapshot = useAnomalies()
  const { liveAnomalies } = useAdminSocket()

  const items = useMemo<FeedItem[]>(() => {
    const live: FeedItem[] = liveAnomalies.map((e) => ({
      id: e.anomalyId,
      at: e.at,
      kind: e.kind,
      severity: e.severity,
    }))
    const rest: FeedItem[] = (snapshot.data ?? []).map((a) => ({
      id: a.id,
      at: a.at,
      kind: a.kind,
      severity: a.severity,
      detail: a.detail,
    }))
    const seen = new Set<string>()
    return [...live, ...rest].filter((i) => (seen.has(i.id) ? false : seen.add(i.id)))
  }, [liveAnomalies, snapshot.data])

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{t('overview.anomalies')}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-72">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {t('overview.noAnomalies')}
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {items.map((item) => (
                <li key={item.id} className="flex items-start gap-2 px-4 py-2.5 text-sm">
                  <span
                    className={cn('mt-1.5 size-2 shrink-0 rounded-full', severityTone(item.severity))}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="font-medium">{item.kind}</p>
                    {item.detail && (
                      <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
                    )}
                    <time className="text-xs text-muted-foreground" dateTime={item.at}>
                      {format.relativeTime(new Date(item.at))}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
