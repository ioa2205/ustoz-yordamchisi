import { Module } from '@nestjs/common'
import { RbacModule } from '../../../common/rbac/rbac.module.js'
import { AdminPermissionsController } from './permissions.controller.js'
import { AdminPermissionsService } from './permissions.service.js'

@Module({
  imports: [RbacModule],
  controllers: [AdminPermissionsController],
  providers: [AdminPermissionsService],
  exports: [AdminPermissionsService],
})
export class AdminPermissionsModule {}
