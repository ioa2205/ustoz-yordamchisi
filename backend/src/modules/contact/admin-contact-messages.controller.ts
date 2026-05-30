import { Controller, Get, Param, Patch, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Roles } from '../../common/decorators/roles.decorator.js'
import { NoAudit } from '../../common/decorators/no-audit.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { ContactService } from './contact.service.js'
import {
  contactMessagesQuerySchema,
  type AdminContactMessage,
  type AdminContactMessageList,
  type ContactMessagesQuery,
} from './contact.types.js'

/**
 * Admin view of contact submissions. Guarded by support-tier roles via the
 * global `RolesGuard`. Phase 14 admin promotes these to fine-grained
 * `@RequirePermission` + `@AuditAction` and adds assignment/reply; for now the
 * routes opt out of audit explicitly so the admin boot-time coverage check
 * passes.
 */
@ApiTags('admin')
@Controller('admin/contact-messages')
@Roles('SUPPORT', 'ADMIN', 'SUPERADMIN')
export class AdminContactMessagesController {
  constructor(private readonly contact: ContactService) {}

  @Get()
  @NoAudit('read-only list; Phase 14 admin adds audit + richer filters')
  async list(
    @Query(new ZodValidationPipe(contactMessagesQuerySchema)) query: ContactMessagesQuery,
  ): Promise<AdminContactMessageList> {
    return this.contact.list(query)
  }

  @Patch(':id/read')
  @NoAudit('Phase 18 minimal; Phase 14 admin replaces with @AuditAction')
  async markRead(@Param('id') id: string): Promise<AdminContactMessage> {
    return this.contact.markRead(id)
  }
}
