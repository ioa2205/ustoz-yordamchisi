import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { FastifyRequest } from 'fastify'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import type { AdminJobActor } from '../../jobs/queues.js'
import { bulkUserActionSchema, type BulkUserActionInput } from './users.schemas.js'
import { AdminUsersService } from './users.service.js'
import type { AdminBulkResult } from './users.types.js'

@ApiTags('admin/users')
@Controller('admin/users')
export class AdminUsersBulkController {
  constructor(private readonly users: AdminUsersService) {}

  /**
   * Bulk suspend / unsuspend / force-logout. Inline at/under 50 ids (one audit
   * row per affected user via `extraEntries`); above 50, enqueued — the bulk
   * processor writes the per-user audit rows itself.
   *
   * Route-level permission is the floor (`users:read`); the action-specific
   * permission is enforced inside the service.
   */
  @Post('bulk')
  @HttpCode(200)
  @RequirePermission('users:read')
  @AuditAction('user.bulk')
  async bulk(
    @Body(new ZodValidationPipe(bulkUserActionSchema)) body: BulkUserActionInput,
    @CurrentUser() admin: AuthUser,
    @Req() req: FastifyRequest,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminBulkResult> {
    const actor: AdminJobActor = {
      adminId: admin.impersonator ?? admin.userId,
      impersonating: admin.impersonator ? admin.userId : undefined,
      ipAddress: req.ip,
      userAgent:
        typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'unknown',
      requestId: String(req.id ?? ''),
    }

    const result = await this.users.bulk(body, admin, actor)

    audit.targetType = 'User'
    if (result.mode === 'queued') {
      audit.after = { mode: 'queued', jobId: result.jobId, count: result.count }
    } else {
      // One audit row per affected user; the `user.bulk` summary row carries the
      // count.
      audit.after = { mode: 'inline', count: result.count }
      audit.extraEntries = (result.results ?? []).map((r) => ({
        action: `user.bulk.${body.action}`,
        targetType: 'User',
        targetId: r.id,
        after: { ok: r.ok, ...(r.error ? { error: r.error } : {}) },
      }))
    }
    return result
  }
}
