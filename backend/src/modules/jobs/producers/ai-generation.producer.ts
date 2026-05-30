import { Injectable } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ulid } from 'ulid'
import type { CreateLessonPlanRequest } from '@app/zod-schemas/ai'
import {
  QueueName,
  QUEUE_POLICIES,
  jobOptionsWithOwner,
  type AiGenerationJob,
} from '../queues.js'

export interface EnqueueLessonPlanArgs {
  userId: string
  requestId?: string
  payload: CreateLessonPlanRequest
}

export interface EnqueueGenericAiArgs {
  userId: string
  requestId?: string
  feature: Exclude<AiGenerationJob['feature'], 'lesson-plan'>
  payload: Record<string, unknown>
}

export interface EnqueueSessionSummaryArgs {
  userId: string
  sessionId: string
  audience: 'teacher' | 'student'
  requestId?: string
}

@Injectable()
export class AiGenerationProducer {
  constructor(
    @InjectQueue(QueueName.AiGeneration) private readonly queue: Queue<AiGenerationJob>,
  ) {}

  async enqueueLessonPlan(args: EnqueueLessonPlanArgs): Promise<{ jobId: string; requestId: string }> {
    const requestId = args.requestId ?? ulid()
    const data: AiGenerationJob = {
      requestId,
      userId: args.userId,
      feature: 'lesson-plan',
      payload: args.payload,
    }
    const job = await this.queue.add('lesson-plan', data, {
      ...jobOptionsWithOwner(QUEUE_POLICIES[QueueName.AiGeneration].jobOptions, args.userId),
      // jobId mirrors requestId so duplicate enqueues from a flaky FE collapse.
      jobId: requestId,
    })
    return { jobId: job.id ?? requestId, requestId }
  }

  async enqueueGeneric(args: EnqueueGenericAiArgs): Promise<{ jobId: string; requestId: string }> {
    const requestId = args.requestId ?? ulid()
    const data: AiGenerationJob = {
      requestId,
      userId: args.userId,
      feature: args.feature,
      payload: args.payload,
    }
    const job = await this.queue.add(args.feature, data, {
      ...jobOptionsWithOwner(QUEUE_POLICIES[QueueName.AiGeneration].jobOptions, args.userId),
      jobId: requestId,
    })
    return { jobId: job.id ?? requestId, requestId }
  }

  /**
   * Phase 15 — refine an existing lesson plan via AI. The worker fetches
   * the current lesson, calls the AI service with the instruction, and
   * stores the proposed-update in the job result. The FE shows a diff
   * preview and then PATCHes if accepted.
   */
  async enqueueLessonRefine(args: {
    userId: string
    requestId?: string | undefined
    lessonId: string
    instruction: string
    mode: 'overwrite' | 'append'
  }): Promise<{ jobId: string; requestId: string }> {
    const requestId = args.requestId ?? ulid()
    const data: AiGenerationJob = {
      requestId,
      userId: args.userId,
      feature: 'lesson-refine',
      payload: {
        lessonId: args.lessonId,
        instruction: args.instruction,
        mode: args.mode,
      },
    }
    const job = await this.queue.add('lesson-refine', data, {
      ...jobOptionsWithOwner(QUEUE_POLICIES[QueueName.AiGeneration].jobOptions, args.userId),
      jobId: requestId,
    })
    return { jobId: job.id ?? requestId, requestId }
  }

  async enqueueSessionSummary(args: EnqueueSessionSummaryArgs): Promise<{ jobId: string; requestId: string }> {
    const requestId = args.requestId ?? ulid()
    const feature = `summary:${args.audience}` as const
    const data: AiGenerationJob = {
      requestId,
      userId: args.userId,
      feature,
      payload: { sessionId: args.sessionId },
    }
    const job = await this.queue.add(feature, data, {
      ...jobOptionsWithOwner(QUEUE_POLICIES[QueueName.AiGeneration].jobOptions, args.userId),
      jobId: requestId,
    })
    return { jobId: job.id ?? requestId, requestId }
  }
}
