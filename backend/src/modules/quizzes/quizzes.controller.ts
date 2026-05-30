import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  createQuizManualSchema,
  libraryQuerySchema,
  type CreateQuizManualInput,
  type LibraryQuery,
  updateQuizSchema,
  type UpdateQuizInput,
} from '@app/zod-schemas/library'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'
import { ExportsService } from '../exports/exports.service.js'
import { QuizzesService, type QuizItem } from './quizzes.service.js'

const scanSchema = z
  .object({
    fileId: z.string().min(1),
    studentId: z.string().min(1).optional(),
  })
  .strict()
type ScanInput = z.infer<typeof scanSchema>

const exportSchema = z
  .object({ format: z.enum(['pdf', 'docx']) })
  .strict()
type ExportInput = z.infer<typeof exportSchema>

@ApiTags('quizzes')
@Controller('quizzes')
export class QuizzesController {
  constructor(
    private readonly quizzes: QuizzesService,
    private readonly aiProducer: AiGenerationProducer,
    private readonly exports: ExportsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(libraryQuerySchema)) q: LibraryQuery,
  ): Promise<{ items: QuizItem[]; nextCursor: string | null }> {
    return this.quizzes.list({
      ownerId: user.userId,
      limit: q.limit,
      ...(q.cursor !== undefined ? { cursor: q.cursor } : {}),
      ...(q.subject !== undefined ? { subject: q.subject } : {}),
      ...(q.gradeLevel !== undefined ? { gradeLevel: q.gradeLevel } : {}),
      ...(q.q !== undefined ? { q: q.q } : {}),
      ...(q.tags !== undefined ? { tags: q.tags } : {}),
    })
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createQuizManualSchema)) body: CreateQuizManualInput,
  ): Promise<QuizItem> {
    return this.quizzes.createManual(user.userId, body)
  }

  @Post('generate')
  @HttpCode(HttpStatus.NOT_IMPLEMENTED)
  generate(): never {
    throw new BusinessException({
      status: HttpStatus.NOT_IMPLEMENTED,
      code: ErrorCodes.SERVICE_UNAVAILABLE,
      message: 'AI quiz generation not yet available — AI service endpoint pending',
    })
  }

  @Post(':id/scan')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ ai: { limit: 30, ttl: 60_000 } })
  async scan(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(scanSchema)) body: ScanInput,
    @Req() req: FastifyRequest,
  ): Promise<{ jobId: string; requestId: string; status: 'queued' }> {
    await this.quizzes.getOne(user.userId, id)
    const { jobId, requestId } = await this.aiProducer.enqueueGeneric({
      userId: user.userId,
      requestId: req.id,
      feature: 'quiz-scan',
      payload: {
        quizId: id,
        fileId: body.fileId,
        ...(body.studentId !== undefined ? { studentId: body.studentId } : {}),
      },
    })
    return { jobId, requestId, status: 'queued' }
  }

  @Post(':id/export')
  @HttpCode(HttpStatus.ACCEPTED)
  async exportQuiz(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(exportSchema)) body: ExportInput,
    @Req() req: FastifyRequest,
  ): Promise<{ jobId: string; status: 'queued' }> {
    await this.quizzes.getOne(user.userId, id)
    return this.exports.enqueue({
      userId: user.userId,
      requestId: req.id,
      resourceType: 'quiz',
      resourceId: id,
      format: body.format,
    })
  }

  @Get(':id')
  async getOne(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<QuizItem> {
    return this.quizzes.getOne(user.userId, id)
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateQuizSchema)) body: UpdateQuizInput,
  ): Promise<QuizItem> {
    return this.quizzes.update(user.userId, id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.quizzes.softDelete(user.userId, id)
  }
}
