import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import {
  QueueName,
  QUEUE_POLICIES,
  jobOptionsWithOwner,
  type RecomputeRiskJob,
} from '../queues.js'

export interface EnqueueRiskArgs {
  userId: string
  classroomId: string
  studentId?: string
  requestId?: string
}

@Injectable()
export class RecomputeRiskProducer {
  constructor(
    @InjectQueue(QueueName.RecomputeRisk) private readonly queue: Queue<RecomputeRiskJob>,
  ) {}

  async enqueue(args: EnqueueRiskArgs): Promise<{ jobId: string; requestId: string }> {
    const requestId = args.requestId ?? ulid()
    const data: RecomputeRiskJob = {
      requestId,
      userId: args.userId,
      classroomId: args.classroomId,
      ...(args.studentId !== undefined ? { studentId: args.studentId } : {}),
    }
    const debounceKey = args.studentId ?? 'classroom'
    const job = await this.queue.add('recompute-risk', data, {
      ...jobOptionsWithOwner(QUEUE_POLICIES[QueueName.RecomputeRisk].jobOptions, args.userId),
      jobId: `risk:${args.classroomId}:${debounceKey}`,
    })
    return { jobId: job.id ?? requestId, requestId }
  }
}
