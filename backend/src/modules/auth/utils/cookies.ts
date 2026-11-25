import { randomBytes } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { EnvService } from '../../../config/env.service.js'
import { CSRF_COOKIE } from '../../../common/middleware/csrf.middleware.js'

export const ACCESS_COOKIE = 'ta_access'
export const REFRESH_COOKIE = 'ta_refresh'

const REFRESH_PATH = '/api/v1/auth'

export function setAuthCookies(
  reply: FastifyReply,
  env: EnvService,
  tokens: { accessToken: string; refreshToken: string; expiresIn: number },
  refreshTtlSeconds: number,
): void {
  const isProd = env.isProduction
  const domain = env.get('COOKIE_DOMAIN')
  reply.setCookie(ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    domain,
    maxAge: tokens.expiresIn,
  })
  reply.setCookie(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: REFRESH_PATH,
    domain,
    maxAge: refreshTtlSeconds,
  })
  // Mint a CSRF cookie on every successful auth so the next state-changing
  // call (refresh, logout) has a token to echo. SameSite=Lax + not-httpOnly
  // is the double-submit pattern.
  issueCsrfCookie(reply, env, refreshTtlSeconds)
}

export function issueCsrfCookie(reply: FastifyReply, env: EnvService, maxAge?: number): void {
  reply.setCookie(CSRF_COOKIE, randomBytes(32).toString('base64url'), {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
    domain: env.get('COOKIE_DOMAIN'),
    ...(maxAge === undefined ? {} : { maxAge }),
  })
}

export function clearAuthCookies(reply: FastifyReply, env: EnvService): void {
  const domain = env.get('COOKIE_DOMAIN')
  reply.clearCookie(ACCESS_COOKIE, { path: '/', domain })
  reply.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH, domain })
  reply.clearCookie(CSRF_COOKIE, { path: '/', domain })
}

export function readRefreshCookie(req: FastifyRequest): string | undefined {
  const cookies = (req as FastifyRequest & { cookies?: Record<string, string> }).cookies
  return cookies?.[REFRESH_COOKIE]
}

export function extractLoginContext(req: FastifyRequest): { userAgent?: string | null; ipAddress?: string | null } {
  const ua = req.headers['user-agent']
  return {
    userAgent: Array.isArray(ua) ? ua[0] : ua ?? null,
    ipAddress: req.ip ?? null,
  }
}
