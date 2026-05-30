import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { AuthModule } from '../auth/auth.module.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { RedisModule } from '../../redis/redis.module.js'
import { ClassScribeModule } from '../class-scribe/class-scribe.module.js'
import { NotificationsModule } from '../notifications/notifications.module.js'
import { WsAuthGuard } from '../../common/guards/ws-auth.guard.js'
import { JobsGateway } from './jobs.gateway.js'
import { MainGateway } from './main.gateway.js'
import { NotificationsGateway } from './notifications.gateway.js'
import { PresenceController } from './presence.controller.js'
import { PresenceService } from './presence.service.js'
import { RedisAdapterService } from './redis-adapter.service.js'
import { ScribeGateway } from './scribe.gateway.js'
import { SocketThrottleInterceptor } from './throttle.interceptor.js'

@Module({
  imports: [AuthModule, JwtModule.register({}), PrismaModule, RedisModule, ClassScribeModule, NotificationsModule],
  controllers: [PresenceController],
  providers: [
    RedisAdapterService,
    WsAuthGuard,
    PresenceService,
    SocketThrottleInterceptor,
    MainGateway,
    ScribeGateway,
    JobsGateway,
    NotificationsGateway,
  ],
  exports: [RedisAdapterService, PresenceService],
})
export class RealtimeModule {}
