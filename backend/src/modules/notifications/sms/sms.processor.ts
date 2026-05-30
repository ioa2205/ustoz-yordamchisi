import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { QueueName, type SmsJob } from '../../jobs/queues.js'
import { SmsService } from './sms.service.js'

@Processor(QueueName.Sms, { concurrency: 5 })
export class SmsProcessor extends WorkerHost {
  constructor(private readonly sms: SmsService) {
    super()
  }

  async process(job: Job<SmsJob>) {
    return this.sms.deliver(job.data)
  }
}
