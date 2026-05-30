import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import { QueueName, QUEUE_POLICIES, jobOptionsWithOwner, type EmailJob } from '../queues.js'

@Injectable()
export class EmailProducer {
  constructor(@InjectQueue(QueueName.Email) private readonly queue: Queue<EmailJob>) {}

  async enqueue(args: Omit<EmailJob, 'requestId'> & { requestId?: string | undefined }): Promise<string> {
    const requestId = args.requestId ?? ulid()
    const job = await this.queue.add(
      `email:${args.template}`,
      { ...args, requestId },
      jobOptionsWithOwner(QUEUE_POLICIES[QueueName.Email].jobOptions, args.userId),
    )
    return job.id ?? requestId
  }
}
