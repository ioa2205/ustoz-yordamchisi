import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { ZodError } from 'zod'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes, httpStatusToErrorCode, type ErrorCode } from '../errors/error-codes.js'
import * as Sentry from '@sentry/node'

interface NormalizedError {
  status: number
  code: ErrorCode
  message: string
  details?: unknown
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp()
    const reply = ctx.getResponse<FastifyReply>()
    const req = ctx.getRequest<FastifyRequest & { id?: string; user?: { id?: string; sub?: string } }>()

    const normalized = this.normalize(exception)
    const requestId = req.id ?? 'unknown'

    const payload = {
      error: {
        code: normalized.code,
        message: normalized.message,
        details: normalized.details,
        requestId,
        documentationUrl: `https://docs.ustoz-yordamchisi.uz/errors/${normalized.code}`,
      },
    }

    const logCtx = {
      requestId,
      method: req.method,
      url: req.url,
      status: normalized.status,
      code: normalized.code,
    }

    if (normalized.status >= 500) {
      this.logger.error(
        { ...logCtx, err: exception instanceof Error ? exception.stack : exception },
        normalized.message,
      )
      const userId = req.user?.id ?? req.user?.sub
      Sentry.captureException(exception, {
        tags: {
          errorCode: normalized.code,
          requestId,
        },
        extra: {
          requestId,
          route: req.routeOptions?.url ?? req.url,
          userId,
        },
      })
    } else {
      this.logger.warn(logCtx, normalized.message)
    }

    void reply.status(normalized.status).send(payload)
  }

  private normalize(exception: unknown): NormalizedError {
    const isDev = process.env.NODE_ENV !== 'production'

    if (exception instanceof BusinessException) {
      const status = exception.getStatus()
      const res = exception.getResponse() as { message?: string; details?: unknown }
      return {
        status,
        code: exception.code,
        message: res.message ?? exception.message,
        details: exception.details ?? res.details,
      }
    }

    if (exception instanceof ZodError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'Invalid input',
        details: exception.issues,
      }
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const response = exception.getResponse()
      let message: string
      let details: unknown
      let code: ErrorCode = httpStatusToErrorCode(status)

      if (typeof response === 'string') {
        message = response
      } else if (response && typeof response === 'object') {
        const r = response as Record<string, unknown>
        if (typeof r.code === 'string') code = r.code as ErrorCode
        if (typeof r.message === 'string') {
          message = r.message
        } else if (Array.isArray(r.message)) {
          message = r.message.join('; ')
          details = r.message
        } else {
          message = exception.message
        }
        if (r.details !== undefined) details = r.details
      } else {
        message = exception.message
      }

      const result: NormalizedError = { status, code, message }
      if (details !== undefined) result.details = details
      return result
    }

    const err = exception instanceof Error ? exception : new Error(String(exception))
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCodes.INTERNAL_ERROR,
      message: isDev ? err.message : 'Internal server error',
      details: isDev ? { name: err.name, stack: err.stack } : undefined,
    }
  }
}
