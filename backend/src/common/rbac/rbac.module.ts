import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { RedisModule } from '../../redis/redis.module.js'
import { PermissionService } from './permission.service.js'

@Module({
  imports: [PrismaModule, RedisModule],
  providers: [PermissionService],
  exports: [PermissionService],
})
export class RbacModule {}
