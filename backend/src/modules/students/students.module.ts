import { Module } from '@nestjs/common'
import { ClassroomsModule } from '../classrooms/classrooms.module.js'
import { StudentsController } from './students.controller.js'
import { StudentsRepository } from './students.repository.js'
import { StudentsService } from './students.service.js'

@Module({
  imports: [ClassroomsModule],
  controllers: [StudentsController],
  providers: [StudentsRepository, StudentsService],
  exports: [StudentsService],
})
export class StudentsModule {}
