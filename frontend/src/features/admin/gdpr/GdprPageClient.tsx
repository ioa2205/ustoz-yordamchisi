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
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { CopyId } from '../components/CopyId'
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
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  COMPLETED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  CANCELLED: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  FAILED: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
}

export function GdprPageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [status, setStatus] = useState<GdprRequestsQuery['status']>(undefined)
  const requests = useDsrRequests(status ? { status } : undefined)
  const cancel = useCancelDsr()
  const [cancelTarget, setCancelTarget] = useState<DsrInfo | null>(null)

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader
          eyebrow={t('navGroups.infra')}
          title={t('nav.gdpr')}
          actions={
            <Select
              value={status ?? ALL}
              onValueChange={(v) =>
                setStatus(v === ALL ? undefined : (v as GdprRequestsQuery['status']))
              }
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
          }
        />
      </Reveal>

      <Card>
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
                  <li
                    key={r.id}
                    className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{t(`gdpr.kind.${r.kind}`)}</Badge>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-medium',
                          STATUS_TONE[r.status],
                        )}
                      >
                        {t(`gdpr.statusEnum.${r.status}`)}
                      </span>
                    </div>
                    <CopyId
                      value={r.userId}
                      copyLabel={t('gdpr.copyUserId')}
                      truncate
                      className="min-w-0 sm:flex-1"
                    />
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted-foreground sm:ml-auto sm:justify-end">
                      <span>
                        {t('gdpr.requested')}:{' '}
                        {format.dateTime(new Date(r.requestedAt), { dateStyle: 'short' })}
                      </span>
                      {r.scheduledFor && (
                        <span className="text-warning">
                          {t('gdpr.scheduled')}:{' '}
                          {format.dateTime(new Date(r.scheduledFor), { dateStyle: 'short' })}
                        </span>
                      )}
                    </div>
                    {canCancel && (
                      <Can permission="gdpr:delete">
                        <Button
                          variant="outline"
                          size="sm"
                          className="self-start sm:self-auto"
                          onClick={() => setCancelTarget(r)}
                        >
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
