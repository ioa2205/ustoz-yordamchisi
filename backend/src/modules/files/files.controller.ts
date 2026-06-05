import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { Public } from '../../common/decorators/public.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { FilesService } from './files.service.js'
import {
  localUploadBodySchema,
  scannedSchema,
  uploadedSchema,
  uploadUrlSchema,
  type ScannedInput,
  type UploadedInput,
  type UploadUrlInput,
} from './files.schemas.js'

@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post('upload-url')
  async uploadUrl(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(uploadUrlSchema)) body: UploadUrlInput,
  ) {
    return this.files.createUploadUrl(user, body)
  }

  @Post('uploaded')
  async uploaded(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(uploadedSchema)) body: UploadedInput,
  ) {
    return this.files.confirmUploaded(user, body.key, body.sha256)
  }

  @Public()
  @Put('local-upload/:token')
  @HttpCode(HttpStatus.NO_CONTENT)
  async localUpload(
    @Param('token') token: string,
    @Req() req: FastifyRequest,
    @Body(new ZodValidationPipe(localUploadBodySchema)) body: Buffer | string,
  ): Promise<void> {
    await this.files.receiveLocalUpload(
      token,
      Buffer.isBuffer(body) ? body : Buffer.from(body),
      req.headers['content-type'],
    )
  }

  @Public()
  @Get('local-download/:token')
  async localDownload(
    @Param('token') token: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Buffer> {
    const file = await this.files.readLocalDownload(token)
    if (file.contentType) reply.header('content-type', file.contentType)
    return file.body
  }

  @Post('*')
  async scanned(
    @CurrentUser() user: AuthUser,
    @Req() req: FastifyRequest,
    @Body(new ZodValidationPipe(scannedSchema)) body: ScannedInput,
  ) {
    const key = extractKey(req.url, '/scanned')
    return this.files.markScanned(user, key, body.status)
  }

  @Get('*')
  async downloadUrl(@CurrentUser() user: AuthUser, @Req() req: FastifyRequest) {
    const key = extractKey(req.url, '/url')
    return this.files.getDownloadUrl(user, key)
  }

  @Delete('*')
  @Header('content-length', '0')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Req() req: FastifyRequest): Promise<void> {
    const key = extractKey(req.url)
    await this.files.softDelete(user, key)
  }
}

function extractKey(url: string, suffix = ''): string {
  const path = url.split('?')[0] ?? ''
  const marker = '/files/'
  const start = path.indexOf(marker)
  const raw = start === -1 ? path : path.slice(start + marker.length)
  const withoutSuffix = suffix && raw.endsWith(suffix) ? raw.slice(0, -suffix.length) : raw
  return decodeURIComponent(withoutSuffix.replace(/^\/+|\/+$/g, ''))
}
