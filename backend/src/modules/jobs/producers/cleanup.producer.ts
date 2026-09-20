import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import { QueueName, QUEUE_POLICIES, SYSTEM_JOB_OWNER, type CleanupJob } from '../queues.js'

@Injectable()
export class CleanupProducer implements OnApplicationBootstrap {
  private readonly logger = new Logger(CleanupProducer.name)

  constructor(@InjectQueue(QueueName.Cleanup) private readonly queue: Queue<CleanupJob>) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      'daily-r2-trash-audit',
      { pattern: '0 3 * * *' },
      {
        name: 'r2-trash-audit',
        data: { requestId: ulid(), userId: SYSTEM_JOB_OWNER, task: 'r2-trash-audit' },
        opts: QUEUE_POLICIES[QueueName.Cleanup].jobOptions,
      },
    )
    this.logger.log('cleanup_repeatable_job_registered')
  }
}
