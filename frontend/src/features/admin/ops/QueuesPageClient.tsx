'use client'

import { useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  cn,
  toast,
} from '@app/ui'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useOpsMutations, useQueueJobs, useQueues } from '../hooks'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { StatTile } from '../components/StatTile'
import { CopyId } from '../components/CopyId'
import { LivePill } from '../components/LivePill'
import type { QueueJobState, QueueSummary } from '../api/types'

const STATES: QueueJobState[] = ['failed', 'active', 'delayed', 'completed', 'waiting']

export function QueuesPageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const queues = useQueues()
  const [openQueue, setOpenQueue] = useState<string | null>(null)
  const [drainQueueName, setDrainQueueName] = useState<string | null>(null)
  const { drainQueue } = useOpsMutations()

  const all = queues.data ?? []
  const sum = (pick: (q: QueueSummary) => number) => all.reduce((acc, q) => acc + pick(q), 0)
  const totalFailed = sum((q) => q.failed)
  const totalDeadLetter = sum((q) => q.deadLetter)

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader
          eyebrow={t('navGroups.infra')}
          title={t('ops.queuesTitle')}
          actions={<LivePill />}
        />
      </Reveal>

      {/* Aggregate status row — the at-a-glance health of all queues. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t('ops.depth')} value={format.number(sum((q) => q.depth))} />
        <StatTile label={t('ops.active')} value={format.number(sum((q) => q.active))} tone="accent" />
        <StatTile
          label={t('ops.failed')}
          value={format.number(totalFailed)}
          tone={totalFailed ? 'danger' : 'default'}
        />
        <StatTile
          label={t('ops.deadLetter')}
          value={format.number(totalDeadLetter)}
          tone={totalDeadLetter ? 'danger' : 'default'}
        />
      </div>

      {queues.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {all.map((q) => (
            <QueueCard
              key={q.name}
              queue={q}
              onInspect={() => setOpenQueue(q.name)}
              onDrain={() => setDrainQueueName(q.name)}
            />
          ))}
        </div>
      )}

      <QueueJobsDialog name={openQueue} onOpenChange={(o) => !o && setOpenQueue(null)} />

      <ConfirmDialog
        open={drainQueueName !== null}
        onOpenChange={(o) => !o && setDrainQueueName(null)}
        title={t('ops.drainTitle')}
        description={t('ops.drainDescription', { name: drainQueueName ?? '' })}
        confirmLabel={t('ops.drain')}
        onConfirm={async () => {
          if (drainQueueName) {
            await drainQueue.mutateAsync(drainQueueName)
            toast.success(t('ops.drained'))
          }
        }}
      />
    </div>
  )
}

function Metric({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div>
      <p className={`text-lg font-semibold tabular-nums ${tone ?? ''}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function QueueCard({
  queue,
  onInspect,
  onDrain,
}: {
  queue: QueueSummary
  onInspect: () => void
  onDrain: () => void
}) {
  const t = useTranslations('admin')
  const unhealthy = queue.failed > 0 || queue.deadLetter > 0
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <span
            className={cn(
              'size-2 shrink-0 rounded-full',
              queue.paused ? 'bg-muted-foreground/50' : unhealthy ? 'bg-destructive' : 'bg-success',
            )}
            aria-hidden
          />
          <span className="font-mono">{queue.name}</span>
        </CardTitle>
        {queue.paused && <Badge variant="outline">{t('ops.paused')}</Badge>}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Metric label={t('ops.depth')} value={queue.depth} />
          <Metric label={t('ops.active')} value={queue.active} />
          <Metric label={t('ops.completed')} value={queue.completed} />
          <Metric label={t('ops.failed')} value={queue.failed} tone={queue.failed ? 'text-destructive' : ''} />
          <Metric label={t('ops.delayed')} value={queue.delayed} />
          <Metric
            label={t('ops.deadLetter')}
            value={queue.deadLetter}
            tone={queue.deadLetter ? 'text-destructive' : ''}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onInspect}>
            {t('ops.inspect')}
          </Button>
          <Button variant="destructive" size="sm" onClick={onDrain}>
            {t('ops.drain')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function QueueJobsDialog({
  name,
  onOpenChange,
}: {
  name: string | null
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [state, setState] = useState<QueueJobState>('failed')
  const jobs = useQueueJobs(name ?? undefined, { state, limit: 50 })
  const { retryQueueJob } = useOpsMutations()

  return (
    <Dialog open={name !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('ops.jobsTitle', { name: name ?? '' })}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Select value={state} onValueChange={(v) => setState(v as QueueJobState)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATES.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`ops.jobState.${s}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {jobs.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (jobs.data ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('ops.noJobs')}</p>
          ) : (
            <ul className="max-h-80 divide-y divide-border/60 overflow-y-auto text-sm">
              {(jobs.data ?? []).map((job) => (
                <li key={job.id} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <CopyId value={job.id} copyLabel={t('ops.copyJobId')} truncate />
                    <span className="block truncate text-xs text-muted-foreground">
                      {job.name} · {t('ops.attempts', { n: job.attemptsMade })} ·{' '}
                      {format.relativeTime(new Date(job.timestamp))}
                    </span>
                    {job.failedReason && (
                      <span className="block truncate text-xs text-destructive">{job.failedReason}</span>
                    )}
                  </span>
                  {name && (state === 'failed' || state === 'delayed') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        retryQueueJob.mutate(
                          { name, jobId: job.id },
                          { onSuccess: () => toast.success(t('ops.retried')) },
                        )
                      }
                    >
                      {t('ops.retry')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
