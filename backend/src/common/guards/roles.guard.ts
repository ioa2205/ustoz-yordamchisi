import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { FastifyRequest } from 'fastify'
import type { Role } from '@prisma/client'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes } from '../errors/error-codes.js'
import { ROLES_KEY } from '../decorators/roles.decorator.js'
import type { AuthUser } from '../types/auth.types.js'

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (!required || required.length === 0) return true

    const req = context.switchToHttp().getRequest<FastifyRequest & { user?: AuthUser }>()
    const user = req.user
    if (!user) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Authentication required',
      })
    }
    if (!required.includes(user.role)) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Insufficient role',
        details: { requiredRoles: required, actualRole: user.role },
      })
    }
    return true
  }
}
