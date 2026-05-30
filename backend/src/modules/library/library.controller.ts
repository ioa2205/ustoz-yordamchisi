import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  favoriteRequestSchema,
  libraryQuerySchema,
  type FavoriteRequest,
  type LibraryItemType,
  type LibraryQuery,
  type LibrarySummary,
  LIBRARY_ITEM_TYPES,
} from '@app/zod-schemas/library'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { LibraryService } from './library.service.js'

@ApiTags('library')
@Controller('library')
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(libraryQuerySchema)) q: LibraryQuery,
  ): Promise<{ items: LibrarySummary[]; nextCursor: string | null }> {
    return this.library.list(user.userId, q)
  }

  @Post('favorite')
  async favorite(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(favoriteRequestSchema)) body: FavoriteRequest,
  ): Promise<{ favoritedAt: string }> {
    return this.library.favorite(user.userId, body)
  }

  @Delete('favorite/:type/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unfavorite(
    @CurrentUser() user: AuthUser,
    @Param('type') type: string,
    @Param('itemId') itemId: string,
  ): Promise<void> {
    if (!(LIBRARY_ITEM_TYPES as readonly string[]).includes(type)) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.VALIDATION_ERROR,
        message: `Unknown library item type: ${type}`,
      })
    }
    await this.library.unfavorite(user.userId, type as LibraryItemType, itemId)
  }
}
