import { Module } from '@nestjs/common'
import { ConfigModule } from '../../config/config.module.js'
import { RedisModule } from '../../redis/redis.module.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { GoogleCalendarController } from './google-calendar.controller.js'
import { GoogleCalendarService } from './google-calendar.service.js'

/**
 * Third-party integrations the teacher connects from settings. Today this is
 * Google Calendar (OAuth + read-only event sync). The `SyncGoogleCalendarProducer`
 * is injected from the globally-registered JobsModule.
 */
@Module({
  imports: [ConfigModule, RedisModule, PrismaModule],
  controllers: [GoogleCalendarController],
  providers: [GoogleCalendarService],
  exports: [GoogleCalendarService],
})
export class IntegrationsModule {}
