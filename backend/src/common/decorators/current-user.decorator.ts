import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import type { AuthUser } from '../types/auth.types.js'

export const CurrentUser = createParamDecorator(
  (
    data: keyof AuthUser | undefined,
    ctx: ExecutionContext,
  ): AuthUser | AuthUser[keyof AuthUser] | undefined => {
    const req = ctx.switchToHttp().getRequest<FastifyRequest & { user?: AuthUser }>()
    const user = req.user
    if (!user) return undefined
    return data ? user[data] : user
  },
)
