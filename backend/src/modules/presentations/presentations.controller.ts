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
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  createPresentationManualSchema,
  libraryQuerySchema,
  type CreatePresentationManualInput,
  type LibraryQuery,
  updatePresentationSchema,
  type UpdatePresentationInput,
} from '@app/zod-schemas/library'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { ExportsService } from '../exports/exports.service.js'
import { PresentationsService, type PresentationItem } from './presentations.service.js'

const exportSchema = z
  .object({ format: z.enum(['pptx', 'pdf']) })
  .strict()
type ExportInput = z.infer<typeof exportSchema>

@ApiTags('presentations')
@Controller('presentations')
export class PresentationsController {
  constructor(
    private readonly presentations: PresentationsService,
    private readonly exports: ExportsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(libraryQuerySchema)) q: LibraryQuery,
  ): Promise<{ items: PresentationItem[]; nextCursor: string | null }> {
    return this.presentations.list({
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
    @Body(new ZodValidationPipe(createPresentationManualSchema)) body: CreatePresentationManualInput,
  ): Promise<PresentationItem> {
    return this.presentations.createManual(user.userId, body)
  }

  @Post('generate')
  @HttpCode(HttpStatus.NOT_IMPLEMENTED)
  generate(): never {
    throw new BusinessException({
      status: HttpStatus.NOT_IMPLEMENTED,
      code: ErrorCodes.SERVICE_UNAVAILABLE,
      message: 'AI presentation generation not yet available — AI service endpoint pending',
    })
  }

  @Post(':id/export')
  @HttpCode(HttpStatus.ACCEPTED)
  async exportPresentation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(exportSchema)) body: ExportInput,
    @Req() req: FastifyRequest,
  ): Promise<{ jobId: string; status: 'queued' }> {
    await this.presentations.getOne(user.userId, id)
    return this.exports.enqueue({
      userId: user.userId,
      requestId: req.id,
      resourceType: 'presentation',
      resourceId: id,
      format: body.format,
    })
  }

  @Get(':id')
  async getOne(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<PresentationItem> {
    return this.presentations.getOne(user.userId, id)
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updatePresentationSchema)) body: UpdatePresentationInput,
  ): Promise<PresentationItem> {
    return this.presentations.update(user.userId, id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.presentations.softDelete(user.userId, id)
  }
}
