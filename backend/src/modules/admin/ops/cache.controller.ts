import { Body, Controller, Delete, Get, HttpCode } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import { cacheDeleteSchema, type CacheDeleteInput } from './ops.schemas.js'
import { CacheService } from './cache.service.js'
import type { CacheStats } from './ops.types.js'

@ApiTags('admin/ops')
@Controller('admin/ops/cache')
export class AdminCacheController {
  constructor(private readonly cache: CacheService) {}

  @Get('stats')
  @RequirePermission('ops:cache_admin')
  @NoAudit('read-only')
  stats(): Promise<CacheStats> {
    return this.cache.stats()
  }

  @Delete('keys')
  @HttpCode(200)
  @RequirePermission('ops:cache_admin')
  @AuditAction('ops.cache.delete')
  async deleteKeys(
    @Body(new ZodValidationPipe(cacheDeleteSchema)) body: CacheDeleteInput,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ deleted: number }> {
    const result = await this.cache.deleteKeys(body.pattern)
    audit.targetType = 'RedisCache'
    audit.targetId = body.pattern
    audit.after = result
    return result
  }
}
