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
  toast,
} from '@app/ui'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useOpsMutations, useQueueJobs, useQueues } from '../hooks'
import type { QueueJobState, QueueSummary } from '../api/types'

const STATES: QueueJobState[] = ['failed', 'active', 'delayed', 'completed', 'waiting']

export function QueuesPageClient() {
  const t = useTranslations('admin')
  const queues = useQueues()
  const [openQueue, setOpenQueue] = useState<string | null>(null)
  const [drainQueueName, setDrainQueueName] = useState<string | null>(null)
  const { drainQueue } = useOpsMutations()

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t('ops.queuesTitle')}</h1>
      {queues.isLoading ? (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(queues.data ?? []).map((q) => (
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
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm">{queue.name}</CardTitle>
        {queue.paused && <Badge variant="outline">{t('ops.paused')}</Badge>}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Metric label={t('ops.depth')} value={queue.depth} />
          <Metric label={t('ops.active')} value={queue.active} />
          <Metric label={t('ops.completed')} value={queue.completed} />
          <Metric label={t('ops.failed')} value={queue.failed} tone={queue.failed ? 'text-red-600' : ''} />
          <Metric label={t('ops.delayed')} value={queue.delayed} />
          <Metric
            label={t('ops.deadLetter')}
            value={queue.deadLetter}
            tone={queue.deadLetter ? 'text-red-600' : ''}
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
                    <span className="font-mono text-xs">{job.id}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {job.name} · {t('ops.attempts', { n: job.attemptsMade })} ·{' '}
                      {format.relativeTime(new Date(job.timestamp))}
                    </span>
                    {job.failedReason && (
                      <span className="block truncate text-xs text-red-600">{job.failedReason}</span>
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
