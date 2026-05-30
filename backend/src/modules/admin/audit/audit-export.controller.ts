import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { FastifyRequest } from 'fastify'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { AdminJobsProducer } from '../../jobs/producers/admin-jobs.producer.js'
import { buildActor } from '../common/actor.js'
import { describeJob, type AdminJobStatus } from '../common/job-status.js'
import { auditExportSchema, type AuditExportInput } from './audit.schemas.js'

@ApiTags('admin/audit')
@Controller('admin/audit')
export class AuditExportController {
  constructor(private readonly adminJobs: AdminJobsProducer) {}

  /**
   * Enqueue a streamed CSV export of audit rows matching `filter`. The job
   * writes the CSV to R2 (multipart) and returns a 24h signed URL.
   */
  @Post('exports')
  @HttpCode(200)
  @RequirePermission('audit:export')
  @AuditAction('audit.export')
  async create(
    @Body(new ZodValidationPipe(auditExportSchema)) body: AuditExportInput,
    @CurrentUser() admin: AuthUser,
    @Req() req: FastifyRequest,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ jobId: string }> {
    const actor = buildActor(admin, req)
    // Roundtrip through JSON so Date filters become ISO strings for the worker.
    const filter = JSON.parse(JSON.stringify(body.filter ?? {})) as Record<string, unknown>
    const jobId = await this.adminJobs.enqueueExport({
      userId: actor.adminId,
      exportKind: 'audit',
      filter,
      actor,
    })
    audit.after = { jobId, filter }
    return { jobId }
  }

  @Get('exports/:jobId')
  @RequirePermission('audit:export')
  @NoAudit('read-only')
  async status(@Param('jobId') jobId: string): Promise<AdminJobStatus> {
    return describeJob(await this.adminJobs.getJob(jobId), jobId)
  }
}
