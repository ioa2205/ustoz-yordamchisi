import { Controller, Get, Param } from '@nestjs/common'
import { Role } from '@prisma/client'
import { Roles } from '../../common/decorators/roles.decorator.js'
import { PresenceService, type PresenceSnapshot } from './presence.service.js'

@Controller('users')
export class PresenceController {
  constructor(private readonly presence: PresenceService) {}

  @Roles(Role.TEACHER)
  @Get(':id/presence')
  async getPresence(@Param('id') userId: string): Promise<PresenceSnapshot> {
    return this.presence.getPresence(userId)
  }
}
