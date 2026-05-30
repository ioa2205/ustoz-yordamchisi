import { Module } from '@nestjs/common'
import { ConfigModule } from '../../../config/config.module.js'
import { AuthModule } from '../../auth/auth.module.js'
import { ImpersonationController } from './impersonation.controller.js'
import { ImpersonationService } from './impersonation.service.js'

@Module({
  imports: [ConfigModule, AuthModule],
  controllers: [ImpersonationController],
  providers: [ImpersonationService],
  exports: [ImpersonationService],
})
export class ImpersonationModule {}
