'use client'

import { useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  cn,
  toast,
} from '@app/ui'
import { Can } from '../auth/Can'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useCancelDsr, useDsrRequests } from '../hooks'
import type { DSRStatus, DsrInfo, GdprRequestsQuery } from '../api/types'

const ALL = '__all__'
const STATUS_FILTERS: NonNullable<GdprRequestsQuery['status']>[] = [
  'pending',
  'in_progress',
  'completed',
  'cancelled',
  'failed',
]

const STATUS_TONE: Record<DSRStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-zinc-200 text-zinc-700',
  FAILED: 'bg-red-100 text-red-800',
}

export function GdprPageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [status, setStatus] = useState<GdprRequestsQuery['status']>(undefined)
  const requests = useDsrRequests(status ? { status } : undefined)
  const cancel = useCancelDsr()
  const [cancelTarget, setCancelTarget] = useState<DsrInfo | null>(null)

  return (
    <div className="p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t('nav.gdpr')}</h1>
        <Select
          value={status ?? ALL}
          onValueChange={(v) => setStatus(v === ALL ? undefined : (v as GdprRequestsQuery['status']))}
        >
          <SelectTrigger className="w-44" aria-label={t('gdpr.filterStatus')}>
            <SelectValue placeholder={t('gdpr.filterStatus')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('gdpr.allStatuses')}</SelectItem>
            {STATUS_FILTERS.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`gdpr.status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="mt-4">
        <CardContent className="p-0">
          {requests.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (requests.data ?? []).length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">{t('gdpr.empty')}</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {(requests.data ?? []).map((r) => {
                const canCancel = r.status === 'PENDING' && r.kind === 'DELETE'
                return (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <Badge variant="outline">{t(`gdpr.kind.${r.kind}`)}</Badge>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-medium',
                        STATUS_TONE[r.status],
                      )}
                    >
                      {t(`gdpr.statusEnum.${r.status}`)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono text-xs">{r.userId}</span>
                    <span className="hidden text-xs text-muted-foreground sm:inline">
                      {t('gdpr.requested')}: {format.dateTime(new Date(r.requestedAt), { dateStyle: 'short' })}
                    </span>
                    {r.scheduledFor && (
                      <span className="hidden text-xs text-amber-600 md:inline">
                        {t('gdpr.scheduled')}: {format.dateTime(new Date(r.scheduledFor), { dateStyle: 'short' })}
                      </span>
                    )}
                    {canCancel && (
                      <Can permission="gdpr:delete">
                        <Button variant="outline" size="sm" onClick={() => setCancelTarget(r)}>
                          {t('gdpr.cancel')}
                        </Button>
                      </Can>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        title={t('gdpr.cancelTitle')}
        description={t('gdpr.cancelDescription')}
        confirmLabel={t('gdpr.cancel')}
        variant="default"
        onConfirm={async () => {
          if (cancelTarget) {
            await cancel.mutateAsync(cancelTarget.id)
            toast.success(t('gdpr.cancelled'))
          }
        }}
      />
    </div>
  )
}
