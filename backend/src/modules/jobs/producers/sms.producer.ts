import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import { QueueName, QUEUE_POLICIES, jobOptionsWithOwner, type SmsJob } from '../queues.js'

@Injectable()
export class SmsProducer {
  constructor(@InjectQueue(QueueName.Sms) private readonly queue: Queue<SmsJob>) {}

  async enqueue(args: Omit<SmsJob, 'requestId'> & { requestId?: string | undefined }): Promise<string> {
    const requestId = args.requestId ?? ulid()
    const job = await this.queue.add(
      `sms:${args.template}`,
      { ...args, requestId },
      jobOptionsWithOwner(QUEUE_POLICIES[QueueName.Sms].jobOptions, args.userId),
    )
    return job.id ?? requestId
  }
}
