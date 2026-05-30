import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { FastifyRequest } from 'fastify'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes } from '../errors/error-codes.js'
import { REQUIRE_PERMISSION_KEY } from '../decorators/require-permission.decorator.js'
import { PermissionService } from '../rbac/permission.service.js'
import type { AuthUser } from '../types/auth.types.js'

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    )
    if (!required) return true

    const req = context.switchToHttp().getRequest<FastifyRequest & { user?: AuthUser }>()
    const user = req.user
    if (!user) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Authentication required',
      })
    }

    const ok = await this.permissions.hasPermission(user.userId, user.role, required)
    if (!ok) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Permission denied',
        details: { requiredPermission: required },
      })
    }
    return true
  }
}
