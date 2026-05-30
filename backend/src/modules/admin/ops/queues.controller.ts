import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { queueJobsQuerySchema, type QueueJobsQuery } from './ops.schemas.js'
import { QueuesService } from './queues.service.js'
import type { QueueJobInfo, QueueSummary } from './ops.types.js'

@ApiTags('admin/ops')
@Controller('admin/ops/queues')
export class AdminQueuesController {
  constructor(private readonly queues: QueuesService) {}

  @Get()
  @RequirePermission('ops:queue_admin')
  @NoAudit('read-only')
  summary(): Promise<QueueSummary[]> {
    return this.queues.summary()
  }

  @Get(':name/jobs')
  @RequirePermission('ops:queue_admin')
  @NoAudit('read-only')
  jobs(
    @Param('name') name: string,
    @Query(new ZodValidationPipe(queueJobsQuerySchema)) query: QueueJobsQuery,
  ): Promise<QueueJobInfo[]> {
    return this.queues.jobs(name, query.state, query.limit)
  }

  @Post(':name/jobs/:jobId/retry')
  @HttpCode(200)
  @RequirePermission('ops:queue_admin')
  @AuditAction('ops.job.retry')
  async retry(
    @Param('name') name: string,
    @Param('jobId') jobId: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ retried: true }> {
    const result = await this.queues.retryJob(name, jobId)
    audit.targetType = 'BullJob'
    audit.targetId = `${name}:${jobId}`
    audit.after = result
    return result
  }

  /** Pause + drain a queue. Restricted to ADMIN/SUPERADMIN — destructive. */
  @Post(':name/drain')
  @HttpCode(200)
  @RequirePermission('ops:queue_admin')
  @AuditAction('ops.queue.drain')
  async drain(
    @Param('name') name: string,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ drained: true }> {
    if (admin.role !== 'ADMIN' && admin.role !== 'SUPERADMIN') {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Draining a queue requires the ADMIN or SUPERADMIN role',
      })
    }
    const result = await this.queues.drain(name)
    audit.targetType = 'BullQueue'
    audit.targetId = name
    audit.after = result
    return result
  }
}
