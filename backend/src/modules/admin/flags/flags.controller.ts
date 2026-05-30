import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import {
  killswitchSchema,
  updateFlagSchema,
  type KillswitchInput,
  type UpdateFlagInput,
} from './flags.schemas.js'
import { AdminFlagsService } from './flags.service.js'
import type { AdminFeatureFlag } from './flags.types.js'

@ApiTags('admin/flags')
@Controller('admin/flags')
export class AdminFlagsController {
  constructor(private readonly flags: AdminFlagsService) {}

  @Get()
  @RequirePermission('flags:read')
  @NoAudit('read-only')
  list(): Promise<AdminFeatureFlag[]> {
    return this.flags.list()
  }

  @Get(':key')
  @RequirePermission('flags:read')
  @NoAudit('read-only')
  get(@Param('key') key: string): Promise<AdminFeatureFlag> {
    return this.flags.get(key)
  }

  @Patch(':key')
  @RequirePermission('flags:write')
  @AuditAction('flags.update')
  async update(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(updateFlagSchema)) body: UpdateFlagInput,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminFeatureFlag> {
    const { before, after } = await this.flags.update(
      key,
      body,
      admin.impersonator ?? admin.userId,
    )
    audit.targetType = 'FeatureFlag'
    audit.before = before
    audit.after = after
    return after
  }

  /** Emergency kill switch — overrides `enabled`/rollout and short-circuits all evaluation. */
  @Post(':key/killswitch')
  @HttpCode(200)
  @RequirePermission('flags:killswitch')
  @AuditAction('flags.killswitch')
  async killswitch(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(killswitchSchema)) body: KillswitchInput,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminFeatureFlag> {
    const { before, after } = await this.flags.setKillSwitch(
      key,
      body.enabled,
      admin.impersonator ?? admin.userId,
    )
    audit.targetType = 'FeatureFlag'
    audit.before = before
    audit.after = after
    return after
  }
}
