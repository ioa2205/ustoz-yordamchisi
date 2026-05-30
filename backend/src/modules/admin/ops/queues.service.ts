import { Inject, Injectable } from '@nestjs/common'
import type { Job, JobType, Queue } from 'bullmq'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import type { QueueJobInfo, QueueSummary } from './ops.types.js'

/** DI token for the name→Queue map (built in `ops.module.ts`). */
export const ADMIN_QUEUE_MAP = Symbol('ADMIN_QUEUE_MAP')

/** Inspection + control of the BullMQ queues. */
@Injectable()
export class QueuesService {
  constructor(@Inject(ADMIN_QUEUE_MAP) private readonly queues: Map<string, Queue>) {}

  async summary(): Promise<QueueSummary[]> {
    const result: QueueSummary[] = []
    for (const [name, queue] of this.queues) {
      const counts = await queue.getJobCounts()
      const paused = await queue.isPaused()
      result.push({
        name,
        depth: (counts.wait ?? 0) + (counts.waiting ?? 0) + (counts.prioritized ?? 0),
        active: counts.active ?? 0,
        completed: counts.completed ?? 0,
        failed: counts.failed ?? 0,
        delayed: counts.delayed ?? 0,
        paused,
        // BullMQ has no separate DLQ — jobs that exhausted retries sit in `failed`.
        deadLetter: counts.failed ?? 0,
      })
    }
    return result
  }

  async jobs(name: string, state: string, limit: number): Promise<QueueJobInfo[]> {
    const queue = this.require(name)
    const type: JobType = (state === 'waiting' ? 'wait' : state) as JobType
    const jobs = await queue.getJobs([type], 0, limit - 1)
    return Promise.all(jobs.filter((j): j is Job => Boolean(j)).map((j) => this.describe(j)))
  }

  async retryJob(name: string, jobId: string): Promise<{ retried: true }> {
    const job = await this.require(name).getJob(jobId)
    if (!job) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Job not found',
      })
    }
    await job.retry()
    return { retried: true }
  }

  /** Pause + drain a queue. Discards waiting/delayed jobs — dangerous. */
  async drain(name: string): Promise<{ drained: true }> {
    const queue = this.require(name)
    await queue.pause()
    await queue.drain()
    return { drained: true }
  }

  private require(name: string): Queue {
    const queue = this.queues.get(name)
    if (!queue) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: `Unknown queue: ${name}`,
      })
    }
    return queue
  }

  private async describe(job: Job): Promise<QueueJobInfo> {
    return {
      id: String(job.id ?? ''),
      name: job.name,
      state: await job.getState(),
      attemptsMade: job.attemptsMade,
      progress: typeof job.progress === 'number' ? job.progress : 0,
      failedReason: job.failedReason ?? null,
      timestamp: new Date(job.timestamp).toISOString(),
    }
  }
}
