import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { FastifyRequest } from 'fastify'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes } from '../errors/error-codes.js'
import { DENY_DURING_IMPERSONATION_KEY } from '../decorators/deny-during-impersonation.decorator.js'
import type { AuthUser } from '../types/auth.types.js'

@Injectable()
export class DenyDuringImpersonationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const flag = this.reflector.getAllAndOverride<boolean | undefined>(
      DENY_DURING_IMPERSONATION_KEY,
      [context.getHandler(), context.getClass()],
    )
    if (!flag) return true

    const req = context.switchToHttp().getRequest<FastifyRequest & { user?: AuthUser }>()
    if (req.user?.impersonator) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.IMPERSONATION_DENIED,
        message: 'This action is not allowed while impersonating another user',
      })
    }
    return true
  }
}
