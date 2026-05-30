import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  notificationListQuerySchema,
  type NotificationItem,
  type NotificationListQuery,
  type NotificationListResponse,
} from '@app/zod-schemas/notifications'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { NotificationsService } from './notifications.service.js'

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsInAppController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(notificationListQuerySchema)) q: NotificationListQuery,
  ): Promise<NotificationListResponse> {
    return this.notifications.list(user.userId, q)
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: AuthUser): Promise<{ count: number }> {
    return { count: await this.notifications.unreadCount(user.userId) }
  }

  @Patch(':id/read')
  markRead(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<NotificationItem> {
    return this.notifications.markRead(user.userId, id)
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  markAllRead(@CurrentUser() user: AuthUser): Promise<{ updated: number }> {
    return this.notifications.markAllRead(user.userId)
  }
}
