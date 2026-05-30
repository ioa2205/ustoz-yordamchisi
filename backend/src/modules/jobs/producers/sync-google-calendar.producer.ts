import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import {
  QueueName,
  QUEUE_POLICIES,
  jobOptionsWithOwner,
  type SyncGoogleCalendarJob,
} from '../queues.js'

@Injectable()
export class SyncGoogleCalendarProducer {
  constructor(
    @InjectQueue(QueueName.SyncGoogleCalendar)
    private readonly queue: Queue<SyncGoogleCalendarJob>,
  ) {}

  async enqueue(
    args: Omit<SyncGoogleCalendarJob, 'requestId'> & { requestId?: string },
  ): Promise<string> {
    const requestId = args.requestId ?? ulid()
    const job = await this.queue.add(
      'sync-google-calendar:calendar',
      { ...args, requestId },
      jobOptionsWithOwner(QUEUE_POLICIES[QueueName.SyncGoogleCalendar].jobOptions, args.userId),
    )
    return job.id ?? requestId
  }
}
