import { Module } from '@nestjs/common'
import { AdminNotesController } from './notes.controller.js'
import { AdminSavedViewsController } from './saved-views.controller.js'
import { AdminSupportService } from './support.service.js'

@Module({
  controllers: [AdminNotesController, AdminSavedViewsController],
  providers: [AdminSupportService],
  exports: [AdminSupportService],
})
export class AdminSupportModule {}
