import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import {
  QueueName,
  QUEUE_POLICIES,
  jobOptionsWithOwner,
  type SyncEmaktabJob,
} from '../queues.js'

@Injectable()
export class SyncEmaktabProducer {
  constructor(@InjectQueue(QueueName.SyncEmaktab) private readonly queue: Queue<SyncEmaktabJob>) {}

  async enqueue(args: Omit<SyncEmaktabJob, 'requestId'> & { requestId?: string }): Promise<string> {
    const requestId = args.requestId ?? ulid()
    const job = await this.queue.add(
      'sync-emaktab:class',
      { ...args, requestId },
      jobOptionsWithOwner(QUEUE_POLICIES[QueueName.SyncEmaktab].jobOptions, args.userId),
    )
    return job.id ?? requestId
  }
}
