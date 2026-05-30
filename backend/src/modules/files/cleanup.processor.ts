import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { QueueName, type CleanupJob } from '../jobs/queues.js'

@Processor(QueueName.Cleanup, { concurrency: 1 })
export class CleanupProcessor extends WorkerHost {
  private readonly logger = new Logger(CleanupProcessor.name)

  async process(job: Job<CleanupJob>): Promise<{ audited: true }> {
    this.logger.log(
      { jobId: job.id, task: job.data.task },
      'r2_trash_lifecycle_audit_placeholder',
    )
    return { audited: true }
  }
}
