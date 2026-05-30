import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditCapture } from '../../../common/decorators/audit-capture.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import {
  createNoteSchema,
  updateNoteSchema,
  type CreateNoteInput,
  type UpdateNoteInput,
} from './support.schemas.js'
import { AdminSupportService } from './support.service.js'
import type { AdminUserNote } from './support.types.js'

@ApiTags('admin/support')
@Controller('admin/users')
export class AdminNotesController {
  constructor(private readonly support: AdminSupportService) {}

  @Get(':id/notes')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  list(@Param('id') userId: string): Promise<AdminUserNote[]> {
    return this.support.listNotes(userId)
  }

  @Post(':id/notes')
  @HttpCode(200)
  @RequirePermission('support:notes_write')
  @AuditAction('support.note.create')
  @AuditCapture('after')
  async create(
    @Param('id') userId: string,
    @Body(new ZodValidationPipe(createNoteSchema)) body: CreateNoteInput,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminUserNote> {
    const note = await this.support.createNote(userId, admin.impersonator ?? admin.userId, body)
    audit.targetType = 'UserNote'
    audit.targetId = note.id
    audit.after = note
    return note
  }

  @Patch(':id/notes/:noteId')
  @RequirePermission('support:notes_write')
  @AuditAction('support.note.update')
  @AuditCapture('both')
  async update(
    @Param('id') userId: string,
    @Param('noteId') noteId: string,
    @Body(new ZodValidationPipe(updateNoteSchema)) body: UpdateNoteInput,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminUserNote> {
    const { before, after } = await this.support.updateNote(userId, noteId, body)
    audit.targetType = 'UserNote'
    audit.targetId = noteId
    audit.before = before
    audit.after = after
    return after
  }

  @Delete(':id/notes/:noteId')
  @HttpCode(200)
  @RequirePermission('support:notes_write')
  @AuditAction('support.note.delete')
  async remove(
    @Param('id') userId: string,
    @Param('noteId') noteId: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ deleted: true }> {
    const note = await this.support.deleteNote(userId, noteId)
    audit.targetType = 'UserNote'
    audit.targetId = noteId
    audit.before = note
    return { deleted: true }
  }
}
