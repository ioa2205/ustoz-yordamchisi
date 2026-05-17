import type { FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'

export const REQUEST_ID_HEADER = 'x-request-id'

/**
 * Generator passed to Fastify's `genReqId` option. Fastify invokes this only
 * when the configured `requestIdHeader` is absent on the inbound request.
 */
export const genRequestId = (): string => ulid()

/**
 * Echoes `request.id` back to the client on every response.
 */
export const echoRequestIdHook = (
  req: FastifyRequest,
  reply: FastifyReply,
  done: (err?: Error) => void,
): void => {
  void reply.header(REQUEST_ID_HEADER, req.id)
  done()
}
