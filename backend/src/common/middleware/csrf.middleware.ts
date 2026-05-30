import { Injectable, NestMiddleware } from '@nestjs/common'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes } from '../errors/error-codes.js'
import { EnvService } from '../../config/env.service.js'

export const CSRF_COOKIE = 'ta_csrf'
export const CSRF_HEADER = 'x-csrf-token'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Double-submit token. On state-changing requests, the value of cookie
 * `ta_csrf` must match the `x-csrf-token` header (constant-time compare).
 *
 * The token is randomly minted and refreshed on every safe (GET/HEAD/OPTIONS)
 * request when missing. Frontend reads it from the cookie and echoes it on
 * subsequent POSTs.
 *
 * Bearer-only requests on `/auth/mobile/*` and any non-cookie API path do not
 * pass through this middleware (it's mounted explicitly on cookie-auth routes
 * in `AuthModule.configure`).
 */
@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  constructor(private readonly env: EnvService) {}

  use(req: FastifyRequest, reply: FastifyReply, next: (err?: Error) => void): void {
    const cookies =
      (req as FastifyRequest & { cookies?: Record<string, string> }).cookies ??
      parseCookieHeader(req.headers['cookie'])
    const existingCookie = cookies[CSRF_COOKIE]

    if (SAFE_METHODS.has(req.method)) {
      if (!existingCookie) {
        this.setCsrfCookie(reply, randomBytes(32).toString('base64url'))
      }
      next()
      return
    }

    const header = req.headers[CSRF_HEADER]
    const headerValue = Array.isArray(header) ? header[0] : header

    if (!existingCookie || !headerValue) {
      next(
        new BusinessException({
          status: 403,
          code: ErrorCodes.CSRF_TOKEN_MISSING,
          message: 'Missing CSRF token',
        }),
      )
      return
    }

    if (!constantTimeStringEq(existingCookie, headerValue)) {
      next(
        new BusinessException({
          status: 403,
          code: ErrorCodes.CSRF_TOKEN_INVALID,
          message: 'Invalid CSRF token',
        }),
      )
      return
    }

    next()
  }

  private setCsrfCookie(reply: FastifyReply, value: string): void {
    const isProd = this.env.isProduction
    reply.setCookie(CSRF_COOKIE, value, {
      httpOnly: false,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      domain: this.env.get('COOKIE_DOMAIN'),
    })
  }
}

function constantTimeStringEq(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

function parseCookieHeader(header: string | string[] | undefined): Record<string, string> {
  if (!header) return {}
  const raw = Array.isArray(header) ? header.join('; ') : header
  const out: Record<string, string> = {}
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    if (!key) continue
    const value = part.slice(idx + 1).trim()
    try {
      out[key] = decodeURIComponent(value)
    } catch {
      out[key] = value
    }
  }
  return out
}
