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
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { ClassScribeService } from './class-scribe.service.js'
import {
  createBookmarkSchema,
  createConsentsSchema,
  createSessionSchema,
  listSessionsSchema,
  transcriptQuerySchema,
  updateSessionSchema,
  type CreateBookmarkInput,
  type CreateConsentsInput,
  type CreateSessionInput,
  type ListSessionsInput,
  type TranscriptQueryInput,
  type UpdateSessionInput,
} from './class-scribe.schemas.js'

@ApiTags('class-scribe')
@Controller('scribe')
export class ClassScribeController {
  constructor(private readonly scribe: ClassScribeService) {}

  @Get('sessions')
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(listSessionsSchema)) query: ListSessionsInput,
  ) {
    return this.scribe.listSessions(user, query)
  }

  @Post('sessions')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createSessionSchema)) body: CreateSessionInput,
  ) {
    return this.scribe.createSession(user, body)
  }

  @Get('sessions/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.scribe.getSession(user, id)
  }

  @Patch('sessions/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateSessionSchema)) body: UpdateSessionInput,
  ) {
    return this.scribe.updateSession(user, id, body)
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.scribe.deleteSession(user, id)
  }

  @Post('sessions/:id/consents')
  createConsents(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createConsentsSchema)) body: CreateConsentsInput,
  ) {
    return this.scribe.createConsents(user, id, body)
  }

  @Delete('sessions/:id/consents/:consentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeConsent(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('consentId') consentId: string,
  ): Promise<void> {
    await this.scribe.revokeConsent(user, id, consentId)
  }

  @Post('sessions/:id/bookmarks')
  createBookmark(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createBookmarkSchema)) body: CreateBookmarkInput,
  ) {
    return this.scribe.createBookmark(user, id, body)
  }

  @Post('sessions/:id/end')
  end(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.scribe.endSession(user, id)
  }

  @Get('sessions/:id/transcript')
  transcript(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query(new ZodValidationPipe(transcriptQuerySchema)) query: TranscriptQueryInput,
  ) {
    return this.scribe.listTranscript(user, id, query)
  }

  @Get('sessions/:id/summaries')
  summaries(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.scribe.getSummaries(user, id)
  }

  @Get('sessions/:id/audio-url')
  audioUrl(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.scribe.getAudioUrl(user, id)
  }
}
