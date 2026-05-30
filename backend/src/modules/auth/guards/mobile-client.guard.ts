import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'

@Injectable()
export class MobileClientGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<FastifyRequest>()
    const header = req.headers['x-client']
    const value = Array.isArray(header) ? header[0] : header
    if (value !== 'mobile') {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.CLIENT_HEADER_REQUIRED,
        message: 'X-Client header must be "mobile" on this endpoint',
      })
    }
    return true
  }
}
