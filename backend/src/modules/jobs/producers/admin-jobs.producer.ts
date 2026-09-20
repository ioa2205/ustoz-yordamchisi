import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Job, JobsOptions, Queue } from 'bullmq'
import { ulid } from 'ulid'
import {
  QUEUE_POLICIES,
  QueueName,
  SYSTEM_JOB_OWNER,
  type AdminBulkUserActionJob,
  type AdminExportJob,
  type AdminGdprJob,
} from '../queues.js'

/**
 * Producer for the `admin` queue. The queue carries several job kinds keyed by
 * BullMQ job name; `AdminQueueProcessor` (in the admin module) dispatches them.
 *
 * Exported globally by `JobsModule`, so any admin sub-module can inject it
 * without depending on the worker wiring.
 */
@Injectable()
export class AdminJobsProducer {
  constructor(@InjectQueue(QueueName.Admin) private readonly queue: Queue) {}

  private get opts(): JobsOptions {
    return QUEUE_POLICIES[QueueName.Admin].jobOptions
  }

  /** Bulk suspend / unsuspend / force-logout for > 50 users. */
  async enqueueBulkUserAction(
    data: Omit<AdminBulkUserActionJob, 'requestId'> & { requestId?: string },
  ): Promise<string> {
    const requestId = data.requestId ?? ulid()
    const job = await this.queue.add('bulk-user-action', { ...data, requestId }, this.opts)
    return job.id ?? requestId
  }

  /** Streamed CSV export (audit / users / ai-usage). */
  async enqueueExport(
    data: Omit<AdminExportJob, 'requestId'> & { requestId?: string },
  ): Promise<string> {
    const requestId = data.requestId ?? ulid()
    const job = await this.queue.add(
      `export-${data.exportKind}`,
      { ...data, requestId },
      this.opts,
    )
    return job.id ?? requestId
  }

  /** GDPR data-subject-request processing (export / delete). */
  async enqueueGdpr(
    data: Omit<AdminGdprJob, 'requestId'> & { requestId?: string },
  ): Promise<string> {
    const requestId = data.requestId ?? ulid()
    const job = await this.queue.add(`gdpr-${data.kind}`, { ...data, requestId }, this.opts)
    return job.id ?? requestId
  }

  /**
   * Register a cron-scheduled job idempotently. A stable `jobId` plus the same
   * repeat pattern means re-running boot does not stack duplicate schedulers.
   */
  async registerRepeatable(name: string, pattern: string): Promise<void> {
    await this.queue.add(
      name,
      { requestId: `cron:${name}`, userId: SYSTEM_JOB_OWNER, scheduled: true },
      { repeat: { pattern }, jobId: `cron:${name}` },
    )
  }

  /** Fetch a job for status polling (export / bulk progress endpoints). */
  getJob(jobId: string): Promise<Job | undefined> {
    return this.queue.getJob(jobId)
  }
}
