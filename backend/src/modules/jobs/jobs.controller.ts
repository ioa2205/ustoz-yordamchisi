import { Controller, Get, Param, HttpStatus } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { InjectQueue } from '@nestjs/bullmq'
import type { Job, Queue } from 'bullmq'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { resolveTenantScope } from '../../prisma/resolve-tenant-scope.js'
import { ALL_QUEUE_NAMES, QueueName } from './queues.js'

export interface JobStatusResponse {
  id: string
  name: string
  status: 'queued' | 'active' | 'completed' | 'failed' | 'delayed' | 'waiting-children' | 'unknown'
  progress: number | object | string | boolean | null
  result: unknown
  error: string | null
  attempts: number
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
}



@ApiTags('jobs')
@Controller('jobs')
export class JobsController {
  // BullMQ stores jobs under per-queue Redis keys, so we have to look in each.
  // The dataset is small and lookup is O(1) per queue.
  private readonly queues: Map<QueueName, Queue>

  constructor(
    @InjectQueue(QueueName.AiGeneration) aiGeneration: Queue,
    @InjectQueue(QueueName.Email) email: Queue,
    @InjectQueue(QueueName.Export) exportQ: Queue,
    @InjectQueue(QueueName.RecomputeRisk) recomputeRisk: Queue,
    @InjectQueue(QueueName.SyncEmaktab) syncEmaktab: Queue,
    @InjectQueue(QueueName.SyncGoogleCalendar) syncGoogleCalendar: Queue,
  ) {
    this.queues = new Map<QueueName, Queue>([
      [QueueName.AiGeneration, aiGeneration],
      [QueueName.Email, email],
      [QueueName.Export, exportQ],
      [QueueName.RecomputeRisk, recomputeRisk],
      [QueueName.SyncEmaktab, syncEmaktab],
      [QueueName.SyncGoogleCalendar, syncGoogleCalendar],
    ])
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<JobStatusResponse> {
    const found = await this.lookupJob(id)
    if (!found) {
      throw new BusinessException({
        status: HttpStatus.NOT_FOUND,
        code: ErrorCodes.NOT_FOUND,
        message: 'Job not found',
      })
    }
    const { job, queueName } = found

    const ownerId = (job.data as { userId?: string } | undefined)?.userId
    // Phase 3: the old ADMIN_ROLES set is replaced by the scope model. A job
    // belonging to someone else is visible only to a user whose request
    // resolved to a wider scope than their own school.
    const readsAcrossOwners = resolveTenantScope(user).scope !== 'school'
    if (!readsAcrossOwners && ownerId !== user.userId) {
      // Mirror the 404 shape — never leak existence of someone else's job.
      throw new BusinessException({
        status: HttpStatus.NOT_FOUND,
        code: ErrorCodes.NOT_FOUND,
        message: 'Job not found',
      })
    }

    const rawState = await job.getState()
    const state = rawState === 'waiting' || rawState === 'prioritized' ? 'queued' : rawState
    return {
      id: job.id ?? id,
      name: `${queueName}:${job.name}`,
      status: state as JobStatusResponse['status'],
      progress: job.progress ?? 0,
      result: job.returnvalue ?? null,
      error: job.failedReason ?? null,
      attempts: job.attemptsMade,
      createdAt: new Date(job.timestamp).toISOString(),
      startedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
      finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
    }
  }

  private async lookupJob(id: string): Promise<{ job: Job; queueName: QueueName } | null> {
    for (const name of ALL_QUEUE_NAMES) {
      const queue = this.queues.get(name)
      if (!queue) continue
      const job = await queue.getJob(id)
      if (job) return { job, queueName: name }
    }
    return null
  }
}
