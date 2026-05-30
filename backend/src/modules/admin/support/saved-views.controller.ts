import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import {
  createSavedViewSchema,
  savedViewsQuerySchema,
  updateSavedViewSchema,
  type CreateSavedViewInput,
  type SavedViewsQuery,
  type UpdateSavedViewInput,
} from './support.schemas.js'
import { AdminSupportService } from './support.service.js'
import type { AdminSavedViewInfo } from './support.types.js'

/**
 * Saved segment views. Low-risk and user-owned — not audited (every route is
 * explicitly `@NoAudit`). Editing/deleting is owner-or-SUPERADMIN.
 */
@ApiTags('admin/support')
@Controller('admin/saved-views')
export class AdminSavedViewsController {
  constructor(private readonly support: AdminSupportService) {}

  @Get()
  @RequirePermission('users:read')
  @NoAudit('read-only')
  list(
    @CurrentUser() admin: AuthUser,
    @Query(new ZodValidationPipe(savedViewsQuerySchema)) query: SavedViewsQuery,
  ): Promise<AdminSavedViewInfo[]> {
    return this.support.listSavedViews(admin, query.kind)
  }

  @Post()
  @HttpCode(200)
  @RequirePermission('users:read')
  @NoAudit('user-owned saved view; low-risk')
  create(
    @CurrentUser() admin: AuthUser,
    @Body(new ZodValidationPipe(createSavedViewSchema)) body: CreateSavedViewInput,
  ): Promise<AdminSavedViewInfo> {
    return this.support.createSavedView(admin.userId, body)
  }

  @Patch(':id')
  @RequirePermission('users:read')
  @NoAudit('user-owned saved view; low-risk')
  update(
    @Param('id') id: string,
    @CurrentUser() admin: AuthUser,
    @Body(new ZodValidationPipe(updateSavedViewSchema)) body: UpdateSavedViewInput,
  ): Promise<AdminSavedViewInfo> {
    return this.support.updateSavedView(id, admin, body)
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('users:read')
  @NoAudit('user-owned saved view; low-risk')
  async remove(@Param('id') id: string, @CurrentUser() admin: AuthUser): Promise<void> {
    await this.support.deleteSavedView(id, admin)
  }
}
