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
import { createLessonPlanRequestSchema, type CreateLessonPlanRequest } from '@app/zod-schemas/ai'
import {
  createLessonPlanManualSchema,
  lessonsListQuerySchema,
  type CreateLessonPlanManualInput,
  type LessonPlanItem,
  type LessonsListQuery,
  updateLessonPlanSchema,
  type UpdateLessonPlanInput,
} from '@app/zod-schemas/library'
import { z } from 'zod'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'
import { ExportsService, type ExportFormat } from '../exports/exports.service.js'
import { LessonsService } from './lessons.service.js'

const refineSchema = z
  .object({
    instruction: z.string().trim().min(1).max(2000),
    mode: z.enum(['overwrite', 'append']).optional(),
  })
  .strict()
type RefineInput = z.infer<typeof refineSchema>

const exportSchema = z
  .object({
    format: z.enum(['pdf', 'docx']),
  })
  .strict()
type ExportInput = z.infer<typeof exportSchema>

@ApiTags('lessons')
@Controller('lessons')
export class LessonsController {
  constructor(
    private readonly lessons: LessonsService,
    private readonly producer: AiGenerationProducer,
    private readonly exports: ExportsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(lessonsListQuerySchema)) q: LessonsListQuery,
  ): Promise<{ items: LessonPlanItem[]; nextCursor: string | null }> {
    return this.lessons.list({
      ownerId: user.userId,
      limit: q.limit,
      ...(q.cursor !== undefined ? { cursor: q.cursor } : {}),
      ...(q.subject !== undefined ? { subject: q.subject } : {}),
      ...(q.gradeLevel !== undefined ? { gradeLevel: q.gradeLevel } : {}),
      ...(q.q !== undefined ? { q: q.q } : {}),
      ...(q.tags !== undefined ? { tags: q.tags } : {}),
      ...(q.classroomId !== undefined ? { classroomId: q.classroomId } : {}),
    })
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createLessonPlanManualSchema)) body: CreateLessonPlanManualInput,
  ): Promise<LessonPlanItem> {
    return this.lessons.createManual(user.userId, body)
  }

  @Post('generate')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ ai: { limit: 30, ttl: 60_000 } })
  async generate(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createLessonPlanRequestSchema)) body: CreateLessonPlanRequest,
    @Req() req: FastifyRequest,
  ): Promise<{ jobId: string; requestId: string; status: 'queued' }> {
    await this.lessons.verifyGenerateLinks(user.userId, body.classroomId, body.calendarEventId)
    const { jobId, requestId } = await this.producer.enqueueLessonPlan({
      userId: user.userId,
      requestId: req.id,
      payload: body,
    })
    return { jobId, requestId, status: 'queued' }
  }

  @Get(':id')
  async getOne(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<LessonPlanItem> {
    return this.lessons.getOne(user.userId, id)
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateLessonPlanSchema)) body: UpdateLessonPlanInput,
  ): Promise<LessonPlanItem> {
    return this.lessons.update(user.userId, id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.lessons.softDelete(user.userId, id)
  }

  @Post(':id/duplicate')
  async duplicate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<LessonPlanItem> {
    return this.lessons.duplicate(user.userId, id)
  }

  @Post(':id/refine')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ ai: { limit: 30, ttl: 60_000 } })
  async refine(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(refineSchema)) body: RefineInput,
    @Req() req: FastifyRequest,
  ): Promise<{ jobId: string; requestId: string; status: 'queued' }> {
    // Verify ownership before enqueueing.
    await this.lessons.getOne(user.userId, id)
    const { jobId, requestId } = await this.producer.enqueueLessonRefine({
      userId: user.userId,
      requestId: req.id,
      lessonId: id,
      instruction: body.instruction,
      mode: body.mode ?? 'overwrite',
    })
    return { jobId, requestId, status: 'queued' }
  }

  @Post(':id/export')
  @HttpCode(HttpStatus.ACCEPTED)
  async export(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(exportSchema)) body: ExportInput,
    @Req() req: FastifyRequest,
  ): Promise<{ jobId: string; status: 'queued' }> {
    await this.lessons.getOne(user.userId, id)
    return this.exports.enqueue({
      userId: user.userId,
      requestId: req.id,
      resourceType: 'lesson',
      resourceId: id,
      format: body.format as ExportFormat,
    })
  }
}
