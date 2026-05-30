import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import {
  QueueName,
  type AdminBulkUserActionJob,
  type AdminExportJob,
  type AdminGdprJob,
} from '../jobs/queues.js'
import { AdminJobRunner } from './jobs/admin-job-runner.service.js'
import { AuditService } from './services/audit.service.js'
import { AdminUsersService } from './users/users.service.js'

/**
 * Single dispatcher for the `admin` BullMQ queue — branches on `job.name`.
 * Registered only when `WORKER_MODE` enables processors. Job kinds that need an
 * audit trail write it themselves (the `AuditInterceptor` only covers HTTP).
 */
@Processor(QueueName.Admin, { concurrency: 2 })
export class AdminQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(AdminQueueProcessor.name)

  constructor(
    private readonly users: AdminUsersService,
    private readonly audit: AuditService,
    private readonly runner: AdminJobRunner,
  ) {
    super()
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case 'bulk-user-action':
        return this.handleBulkUserAction(job as Job<AdminBulkUserActionJob>)
      case 'compute-daily-metrics':
        return this.runner.computeDailyMetrics()
      case 'compute-ai-usage-daily':
        return this.runner.computeAiUsageDaily()
      case 'detect-anomalies':
        return this.runner.detectAnomalies()
      case 'expire-impersonations':
        return this.runner.expireImpersonations()
      case 'archive-audit-monthly':
        return this.runner.archiveAuditMonthly()
      case 'gdpr-delete':
        return this.runner.runGdprDeletes()
      case 'gdpr-export':
        return this.runner.runGdprExport(job as Job<AdminGdprJob>)
      case 'export-users':
      case 'export-ai-usage':
      case 'export-audit':
        return this.runner.runExport(job as Job<AdminExportJob>)
      default:
        this.logger.warn(`unhandled admin job: ${job.name}`)
        return { skipped: true }
    }
  }

  private async handleBulkUserAction(
    job: Job<AdminBulkUserActionJob>,
  ): Promise<{ count: number; succeeded: number; failed: number }> {
    const { action, targetIds, reason, actor } = job.data
    let succeeded = 0
    let failed = 0

    for (let i = 0; i < targetIds.length; i++) {
      const targetId = targetIds[i]!
      const base = {
        adminId: actor.adminId,
        action: `user.bulk.${action}`,
        targetType: 'User',
        targetId,
        reason,
        impersonating: actor.impersonating,
        requestId: actor.requestId,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      }
      try {
        const { before, after } = await this.users.applyLifecycleAction(targetId, action)
        await this.audit.log({ ...base, before, after })
        succeeded++
      } catch (err) {
        await this.audit.log({
          ...base,
          action: `${base.action}.failed`,
          after: { error: err instanceof Error ? err.message : 'failed' },
        })
        failed++
      }
      await job.updateProgress(Math.round(((i + 1) / targetIds.length) * 100))
    }

    return { count: targetIds.length, succeeded, failed }
  }
}
