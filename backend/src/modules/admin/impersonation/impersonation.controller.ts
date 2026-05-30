import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'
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
import { startImpersonationSchema, type StartImpersonationInput } from './impersonation.schemas.js'
import { ImpersonationService } from './impersonation.service.js'
import type {
  ActiveImpersonation,
  ImpersonationEndResult,
  ImpersonationStartResult,
} from './impersonation.types.js'

@ApiTags('admin/impersonation')
@Controller('admin/impersonation')
export class ImpersonationController {
  constructor(private readonly impersonation: ImpersonationService) {}

  /**
   * Begin impersonating a TEACHER/STUDENT. Returns the access token in the body
   * (SDK clients) — the caller swaps it in for subsequent requests.
   */
  @Post('start')
  @HttpCode(200)
  @RequirePermission('users:impersonate')
  @AuditAction('user.impersonate.start')
  async start(
    @Body(new ZodValidationPipe(startImpersonationSchema)) body: StartImpersonationInput,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<ImpersonationStartResult> {
    if (admin.impersonator) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.IMPERSONATION_IN_PROGRESS,
        message: 'Cannot start impersonation from within an impersonation session',
      })
    }
    const result = await this.impersonation.start(admin.userId, body)
    audit.targetType = 'User'
    audit.targetId = body.targetUserId
    audit.after = {
      impersonationSessionId: result.impersonationSessionId,
      expiresAt: result.expiresAt,
    }
    return result
  }

  /**
   * End the current impersonation session. Must be called with the
   * impersonation token (the session id is read from the token context).
   */
  @Post('end')
  @HttpCode(200)
  @AuditAction('user.impersonate.end')
  async end(
    @CurrentUser() user: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<ImpersonationEndResult> {
    if (!user.impersonationSessionId) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.IMPERSONATION_NOT_ACTIVE,
        message: 'No active impersonation session in this request context',
      })
    }
    const result = await this.impersonation.end(user.impersonationSessionId)
    audit.targetType = 'ImpersonationSession'
    audit.targetId = result.impersonationSessionId
    audit.after = result
    return result
  }

  @Get('active')
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  listActive(): Promise<ActiveImpersonation[]> {
    return this.impersonation.listActive()
  }
}
