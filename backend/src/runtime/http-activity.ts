import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { RuntimeService } from './runtime.service.js'

export function registerHttpActivity(server: FastifyInstance, runtime: RuntimeService): void {
  const pending = new WeakMap<FastifyRequest, () => void>()
  server.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0]
    if (
      request.method === 'OPTIONS' ||
      path === '/health/live' ||
      path === '/api/v1/health/live' ||
      path === '/api/v1/runtime/config'
    )
      return
    try {
      pending.set(request, await runtime.enter())
    } catch {
      // Dependency wake failure is availability, never an auth rejection.
      return reply.code(503).header('retry-after', '3').send({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is waking up. Please retry shortly.',
      })
    }
  })
  server.addHook('onResponse', async (request) => {
    pending.get(request)?.()
    pending.delete(request)
  })
}
