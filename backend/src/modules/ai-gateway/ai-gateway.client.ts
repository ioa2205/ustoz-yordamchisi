import { Injectable, Logger } from '@nestjs/common'
import { EnvService } from '../../config/env.service.js'
import {
  rethrowAiServiceError,
  upstreamTimeoutException,
  upstreamUnavailableException,
} from './ai-gateway.errors.js'

export interface AiGatewayCallOptions {
  requestId: string
  /** Override the default 60 s timeout for long-running calls. */
  timeoutMs?: number
  /** Stream consumer — when set, the caller drains the raw `Response`. */
  asStream?: boolean
}

export interface AiGatewayResponse<T> {
  status: number
  body: T
}

/**
 * Thin HTTP client around the Python AI microservice. Adds the shared-secret
 * header, propagates the request ID, and normalises any non-2xx into the
 * canonical `BusinessException` envelope.
 *
 * Streaming callers pass `asStream: true` and receive the raw `Response` so
 * they can pipe Server-Sent Events directly to the client.
 */
@Injectable()
export class AiGatewayClient {
  private readonly logger = new Logger(AiGatewayClient.name)

  constructor(private readonly env: EnvService) {}

  /** Public for tests: the base URL the client posts to. */
  get baseUrl(): string {
    return this.env.get('AI_SERVICE_URL').replace(/\/$/, '')
  }

  async post<TIn, TOut>(
    path: string,
    payload: TIn,
    options: AiGatewayCallOptions,
  ): Promise<AiGatewayResponse<TOut>> {
    const response = await this.send(path, payload, options)
    const body = await this.parseJson(response)
    if (!response.ok) {
      rethrowAiServiceError(response.status, body)
    }
    return { status: response.status, body: body as TOut }
  }

  /**
   * Streaming variant. Caller is responsible for consuming and closing the
   * response body. Non-2xx still throws via the canonical envelope.
   */
  async postStream<TIn>(
    path: string,
    payload: TIn,
    options: AiGatewayCallOptions,
  ): Promise<Response> {
    const response = await this.send(path, payload, { ...options, asStream: true })
    if (!response.ok) {
      const body = await this.parseJson(response)
      rethrowAiServiceError(response.status, body)
    }
    return response
  }

  private async send<TIn>(
    path: string,
    payload: TIn,
    options: AiGatewayCallOptions,
  ): Promise<Response> {
    const timeoutMs = options.timeoutMs ?? this.env.get('AI_REQUEST_TIMEOUT_MS')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const url = `${this.baseUrl}${path}`
    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-internal-token': this.env.get('AI_INTERNAL_TOKEN'),
          'x-request-id': options.requestId,
          accept: options.asStream ? 'text/event-stream' : 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw upstreamTimeoutException()
      }
      this.logger.error({ url, err }, 'ai_gateway_fetch_failed')
      throw upstreamUnavailableException((err as Error)?.message ?? 'unknown error')
    } finally {
      clearTimeout(timer)
    }
  }

  private async parseJson(response: Response): Promise<unknown> {
    const text = await response.text()
    if (!text) return null
    try {
      return JSON.parse(text)
    } catch {
      return { error: { code: 'UPSTREAM_ERROR', message: text.slice(0, 500) } }
    }
  }
}
