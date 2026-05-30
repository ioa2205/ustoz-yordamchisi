import { Module } from '@nestjs/common'
import { AdminContentController } from './content.controller.js'
import { AdminContentService } from './content.service.js'

@Module({
  controllers: [AdminContentController],
  providers: [AdminContentService],
  exports: [AdminContentService],
})
export class AdminContentModule {}
