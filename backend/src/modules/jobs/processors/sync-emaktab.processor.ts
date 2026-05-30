import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { QueueName, type SyncEmaktabJob } from '../queues.js'

/** Stub — Emaktab integration phase wires this body. */
@Processor(QueueName.SyncEmaktab, { concurrency: 2 })
export class SyncEmaktabProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncEmaktabProcessor.name)

  async process(job: Job<SyncEmaktabJob>): Promise<{ stub: true }> {
    this.logger.log({ jobId: job.id, classId: job.data.classId }, 'sync_emaktab_stub')
    return { stub: true }
  }
}
