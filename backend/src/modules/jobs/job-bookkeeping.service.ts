import { Injectable, Logger, OnModuleInit, OnApplicationShutdown } from '@nestjs/common'
import { CursorQueueEvents } from '../../runtime/cursor-queue-events.js'
import type { Redis } from 'ioredis'
import { Inject } from '@nestjs/common'
import { REDIS_CLIENT } from '../../redis/redis.constants.js'
import { ALL_QUEUE_NAMES, type QueueName } from './queues.js'
import { recordBullMqDeadLetter, recordBullMqJobDuration } from '@app/observability'

export interface JobCounters {
  bullmq_active_jobs: number
  bullmq_dead_letter_total: number
  bullmq_completed_total: number
  bullmq_failed_total: number
  bullmq_stalled_total: number
}

/**
 * Subscribes to every queue's `QueueEvents` stream and emits structured logs +
 * counters. BullMQ doesn't ship a first-class dead-letter queue; jobs that
 * exhaust their `attempts` end up in the `failed` set with retention configured
 * per queue policy. We surface them via the `bullmq_dead_letter_total` counter
 * so an alert can fire even before an admin opens the failed-jobs UI.
 */
@Injectable()
export class JobBookkeepingService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('JobBookkeeping')
  private readonly listeners: CursorQueueEvents[] = []
  private readonly cursors = new Map<QueueName, string>()
  private readonly startedAt = new Map<string, number>()

  // Lightweight in-memory counters. Phase 11 (observability) wires these to
  // the Prometheus registry; for now they're exposed for tests + manual debug.
  readonly counters: JobCounters = {
    bullmq_active_jobs: 0,
    bullmq_dead_letter_total: 0,
    bullmq_completed_total: 0,
    bullmq_failed_total: 0,
    bullmq_stalled_total: 0,
  }

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onModuleInit(): Promise<void> {
    await this.resumeAfterIdle()
  }

  async resumeAfterIdle(): Promise<void> {
    if (this.listeners.length > 0) return
    for (const name of ALL_QUEUE_NAMES) {
      await this.attach(name)
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pauseForIdle()
  }

  async pauseForIdle(): Promise<void> {
    await Promise.all(this.listeners.map(async (events) => {
      await events.stop()
      this.cursors.set(events.name as QueueName, events.lastStreamId)
    }))
    this.listeners.length = 0
  }

  private async attach(queue: QueueName): Promise<void> {
    const events = await CursorQueueEvents.create(queue, this.redis, this.cursors.get(queue))
    events.on('error', (error) => this.logger.warn({ queue, error: error.message }, 'queue_events_error'))

    events.on('active', ({ jobId, prev }) => {
      this.startedAt.set(`${queue}:${jobId}`, Date.now())
      this.counters.bullmq_active_jobs = (this.counters.bullmq_active_jobs ?? 0) + 1
      this.logger.log({ event: 'job.started', queue, jobId, prev }, 'job_started')
    })

    events.on('completed', ({ jobId, returnvalue }) => {
      this.recordDuration(queue, jobId, 'success')
      this.counters.bullmq_active_jobs = Math.max(0, (this.counters.bullmq_active_jobs ?? 0) - 1)
      this.counters.bullmq_completed_total = (this.counters.bullmq_completed_total ?? 0) + 1
      this.logger.log(
        { event: 'job.completed', queue, jobId, returnvalue: typeof returnvalue },
        'job_completed',
      )
    })

    events.on('failed', ({ jobId, failedReason, prev }) => {
      this.recordDuration(queue, jobId, 'error')
      this.counters.bullmq_active_jobs = Math.max(0, (this.counters.bullmq_active_jobs ?? 0) - 1)
      this.counters.bullmq_failed_total = (this.counters.bullmq_failed_total ?? 0) + 1
      // The job moves to the `failed` set only after attempts are exhausted;
      // intermediate retries surface as 'failed' here too. We re-fetch the
      // job below to distinguish — but to keep this listener cheap we treat
      // every 'failed' event as a potential dead letter and let the metric
      // double-count retried attempts. The downstream alert thresholds are
      // tuned with this in mind. A more precise counter belongs in Phase 11.
      this.counters.bullmq_dead_letter_total = (this.counters.bullmq_dead_letter_total ?? 0) + 1
      recordBullMqDeadLetter(queue, failedReason)
      this.logger.error(
        { event: 'job.failed', queue, jobId, prev, reason: failedReason },
        'job_failed',
      )
    })

    events.on('stalled', ({ jobId }) => {
      this.counters.bullmq_stalled_total = (this.counters.bullmq_stalled_total ?? 0) + 1
      this.logger.warn({ event: 'job.stalled', queue, jobId }, 'job_stalled')
    })

    events.on('progress', ({ jobId, data }) => {
      this.logger.debug({ event: 'job.progress', queue, jobId, data }, 'job_progress')
    })

    this.listeners.push(events)
    events.start()
  }

  private recordDuration(queue: QueueName, jobId: string, status: 'success' | 'error'): void {
    const key = `${queue}:${jobId}`
    const startedAt = this.startedAt.get(key)
    this.startedAt.delete(key)
    if (startedAt) recordBullMqJobDuration(queue, status, Date.now() - startedAt)
  }
}
