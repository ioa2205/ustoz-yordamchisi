import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import { QueueName, QUEUE_POLICIES, jobOptionsWithOwner, type VirusScanJob } from '../queues.js'

@Injectable()
export class VirusScanProducer {
  constructor(@InjectQueue(QueueName.VirusScan) private readonly queue: Queue<VirusScanJob>) {}

  async enqueue(args: Omit<VirusScanJob, 'requestId'> & { requestId?: string | undefined }): Promise<string> {
    const requestId = args.requestId ?? ulid()
    const job = await this.queue.add(
      'virus-scan',
      { ...args, requestId },
      jobOptionsWithOwner(QUEUE_POLICIES[QueueName.VirusScan].jobOptions, args.userId),
    )
    return job.id ?? requestId
  }
}
