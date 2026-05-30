import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { CommunityPostStatus } from '@prisma/client'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { AdminContentService, type ModeratedPost } from './content.service.js'

@ApiTags('admin/content')
@Controller('admin/content')
export class AdminContentController {
  constructor(private readonly content: AdminContentService) {}

  @Get('reports')
  @RequirePermission('content:moderate')
  @NoAudit('read-only')
  reports(): { data: never[]; note: string } {
    return this.content.listReports()
  }

  @Get('ai-flags')
  @RequirePermission('content:moderate')
  @NoAudit('read-only')
  aiFlags(): { data: never[]; note: string } {
    return this.content.listAiFlags()
  }

  @Post('posts/:id/hide')
  @HttpCode(200)
  @RequirePermission('content:moderate')
  @AuditAction('content.post.hide')
  hide(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<ModeratedPost> {
    return this.moderate(id, CommunityPostStatus.HIDDEN, audit)
  }

  @Post('posts/:id/unhide')
  @HttpCode(200)
  @RequirePermission('content:moderate')
  @AuditAction('content.post.unhide')
  unhide(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<ModeratedPost> {
    return this.moderate(id, CommunityPostStatus.PUBLISHED, audit)
  }

  @Post('posts/:id/delete')
  @HttpCode(200)
  @RequirePermission('content:moderate')
  @AuditAction('content.post.delete')
  remove(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<ModeratedPost> {
    return this.moderate(id, CommunityPostStatus.REMOVED, audit)
  }

  private async moderate(
    id: string,
    status: CommunityPostStatus,
    audit: AdminAuditContext,
  ): Promise<ModeratedPost> {
    const { before, after } = await this.content.setPostStatus(id, status)
    audit.targetType = 'CommunityPost'
    audit.before = before
    audit.after = after
    return after
  }
}
