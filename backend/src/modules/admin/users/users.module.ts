import { Module } from '@nestjs/common'
import { ConfigModule } from '../../../config/config.module.js'
import { RbacModule } from '../../../common/rbac/rbac.module.js'
import { AuthModule } from '../../auth/auth.module.js'
import { AdminUsersController } from './users.controller.js'
import { AdminUsersBulkController } from './bulk.controller.js'
import { AdminUsersService } from './users.service.js'

/**
 * Admin user-lifecycle sub-module. `EmailProducer` / `AdminJobsProducer` come
 * from the globally-exported `JobsModule`; Prisma and Redis are global.
 */
@Module({
  imports: [ConfigModule, RbacModule, AuthModule],
  controllers: [AdminUsersController, AdminUsersBulkController],
  providers: [AdminUsersService],
  exports: [AdminUsersService],
})
export class AdminUsersModule {}
