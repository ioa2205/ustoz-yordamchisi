import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { QuizzesController } from './quizzes.controller.js'
import { QuizzesRepository } from './quizzes.repository.js'
import { QuizzesService } from './quizzes.service.js'

@Module({
  imports: [PrismaModule],
  controllers: [QuizzesController],
  providers: [QuizzesService, QuizzesRepository],
  exports: [QuizzesService, QuizzesRepository],
})
export class QuizzesModule {}
