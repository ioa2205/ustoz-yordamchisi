import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { QueueName, type EmailJob } from '../../jobs/queues.js'
import { EmailService } from './email.service.js'

@Processor(QueueName.Email, { concurrency: 5 })
export class EmailProcessor extends WorkerHost {
  constructor(private readonly email: EmailService) {
    super()
  }

  async process(job: Job<EmailJob>) {
    return this.email.deliver(job.data)
  }
}
