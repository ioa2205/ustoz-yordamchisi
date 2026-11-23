import { Controller, Get, HttpCode, Post } from '@nestjs/common'
import { SkipThrottle } from '@nestjs/throttler'
import { Public } from '../common/decorators/public.decorator.js'
import { RuntimeService } from './runtime.service.js'

@Controller('runtime')
export class RuntimeController {
  constructor(private readonly runtime: RuntimeService) {}

  /** No dependency access: the frontend reads the single backend setting. */
  @Public()
  @SkipThrottle()
  @Get('config')
  config() {
    return this.runtime.config()
  }

  /** The normal auth guard applies, including existing saved sessions. */
  @SkipThrottle()
  @Post('activity')
  @HttpCode(204)
  activity(): void {}
}
