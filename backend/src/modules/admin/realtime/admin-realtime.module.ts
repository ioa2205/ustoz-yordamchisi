import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { ConfigModule } from '../../../config/config.module.js'
import { WsAuthGuard } from '../../../common/guards/ws-auth.guard.js'
import { RbacModule } from '../../../common/rbac/rbac.module.js'
import { AuthModule } from '../../auth/auth.module.js'
import { RealtimeModule } from '../../realtime/realtime.module.js'
import { AdminGateway } from './admin.gateway.js'

/**
 * The `/admin` Socket.io namespace. Reuses `RedisAdapterService` from the
 * Phase 9 realtime module for cross-instance fan-out.
 */
@Module({
  imports: [ConfigModule, JwtModule.register({}), AuthModule, RbacModule, RealtimeModule],
  providers: [WsAuthGuard, AdminGateway],
  exports: [AdminGateway],
})
export class AdminRealtimeModule {}
