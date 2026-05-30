import { Module } from '@nestjs/common'
import { ConfigModule } from '../../config/config.module.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { RedisModule } from '../../redis/redis.module.js'
import { EmailService } from './email/email.service.js'
import { EskizClient } from './sms/eskiz.client.js'
import { SmsService } from './sms/sms.service.js'
import { NotificationPreferencesService } from './preferences.service.js'
import { ResendWebhookController } from './notifications.controller.js'
import { NotificationsService } from './in-app/notifications.service.js'
import { NotificationsInAppController } from './in-app/notifications-in-app.controller.js'

@Module({
  imports: [ConfigModule, PrismaModule, RedisModule],
  controllers: [ResendWebhookController, NotificationsInAppController],
  providers: [
    EmailService,
    SmsService,
    EskizClient,
    NotificationPreferencesService,
    NotificationsService,
  ],
  exports: [
    EmailService,
    SmsService,
    EskizClient,
    NotificationPreferencesService,
    NotificationsService,
  ],
})
export class NotificationsModule {}
