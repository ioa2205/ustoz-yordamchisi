import type { FastifyRequest } from 'fastify'
import type { AuthUser } from '../../../common/types/auth.types.js'
import type { AdminJobActor } from '../../jobs/queues.js'

/**
 * Capture audit attribution for an async job at enqueue time — the HTTP request
 * is gone by the time the worker runs, so the actor must travel in the payload.
 */
export function buildActor(admin: AuthUser, req: FastifyRequest): AdminJobActor {
  return {
    adminId: admin.impersonator ?? admin.userId,
    impersonating: admin.impersonator ? admin.userId : undefined,
    ipAddress: req.ip,
    userAgent:
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'unknown',
    requestId: String(req.id ?? ''),
  }
}
