import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { WsException } from '@nestjs/websockets'
import type { Socket } from 'socket.io'
import type { Role } from '@prisma/client'
import { EnvService } from '../../config/env.service.js'
import { SessionService } from '../../modules/auth/services/session.service.js'
import type { AuthUser } from '../types/auth.types.js'
import { RuntimeService } from '../../runtime/runtime.service.js'

interface WsTokenClaims {
  userId: string
  role: Role
  sessionId: string
  purpose: 'socket'
}

@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly env: EnvService,
    private readonly sessions: SessionService,
    private readonly runtime: RuntimeService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const socket = context.switchToWs().getClient<Socket>()
    if (socket.data.user) return true
    try {
      await this.authenticate(socket)
      return true
    } catch {
      throw new WsException('UNAUTHORIZED')
    }
  }

  async authenticate(socket: Socket): Promise<AuthUser> {
    return this.runtime.run(() => this.authenticateReady(socket))
  }

  private async authenticateReady(socket: Socket): Promise<AuthUser> {
    const token = this.extractToken(socket)
    if (!token) throw new Error('UNAUTHORIZED')

    const claims = await this.verifyToken(token)
    if (
      claims.purpose !== 'socket' ||
      !claims.userId ||
      !claims.sessionId ||
      !claims.role
    ) {
      throw new Error('UNAUTHORIZED')
    }

    const session = await this.sessions.get(claims.sessionId)
    if (!session || session.userId !== claims.userId) throw new Error('UNAUTHORIZED')
    await this.sessions.touch(claims.sessionId)

    const user: AuthUser = {
      userId: claims.userId,
      role: claims.role,
      sessionId: claims.sessionId,
      email: '',
    }
    socket.data.user = user
    return user
  }

  private extractToken(socket: Socket): string | null {
    const auth = socket.handshake.auth as { token?: unknown } | undefined
    return typeof auth?.token === 'string' && auth.token.length > 0 ? auth.token : null
  }

  private async verifyToken(token: string): Promise<WsTokenClaims> {
    let lastError: unknown
    for (const secret of this.env.wsTokenSecrets) {
      try {
        return await this.jwt.verifyAsync<WsTokenClaims>(token, {
          secret,
          issuer: this.env.get('JWT_ISSUER'),
          audience: this.env.get('JWT_AUDIENCE'),
        })
      } catch (err) {
        lastError = err
      }
    }
    throw lastError ?? new Error('UNAUTHORIZED')
  }
}
