import { Module } from '@nestjs/common'
import { ConfigModule } from '../../config/config.module.js'
import { RedisModule } from '../../redis/redis.module.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { FilesController } from './files.controller.js'
import { FilesService } from './files.service.js'
import { LocalFileStore } from './local-file-store.js'
import { R2Client } from './r2.client.js'

@Module({
  imports: [ConfigModule, RedisModule, PrismaModule],
  controllers: [FilesController],
  providers: [FilesService, R2Client, LocalFileStore],
  exports: [FilesService, R2Client, LocalFileStore],
})
export class FilesModule {}
