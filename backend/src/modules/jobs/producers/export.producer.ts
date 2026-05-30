import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import { QueueName, QUEUE_POLICIES, jobOptionsWithOwner, type ExportJob } from '../queues.js'

@Injectable()
export class ExportProducer {
  constructor(@InjectQueue(QueueName.Export) private readonly queue: Queue<ExportJob>) {}

  async enqueue(args: Omit<ExportJob, 'requestId'> & { requestId?: string }): Promise<string> {
    const requestId = args.requestId ?? ulid()
    const job = await this.queue.add(
      `export:${args.resourceType}`,
      { ...args, requestId },
      jobOptionsWithOwner(QUEUE_POLICIES[QueueName.Export].jobOptions, args.userId),
    )
    return job.id ?? requestId
  }
}
