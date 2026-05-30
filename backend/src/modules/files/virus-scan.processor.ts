import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { QueueName, type VirusScanJob } from '../jobs/queues.js'

@Processor(QueueName.VirusScan, { concurrency: 2 })
export class VirusScanProcessor extends WorkerHost {
  private readonly logger = new Logger(VirusScanProcessor.name)

  async process(job: Job<VirusScanJob>): Promise<{ status: 'OK' }> {
    this.logger.log(
      { jobId: job.id, key: job.data.key, sha256: job.data.sha256 },
      'virus_scan_placeholder_ok',
    )
    return { status: 'OK' }
  }
}
