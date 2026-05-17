import type { LoggerService, LogLevel } from '@nestjs/common'
import type { Logger as PinoLogger } from 'pino'

/**
 * Adapter that lets NestJS write through our pino logger from @app/observability.
 * Pino handles redaction and structured JSON output.
 */
export class PinoLoggerService implements LoggerService {
  constructor(private readonly logger: PinoLogger) {}

  log(message: unknown, context?: unknown): void {
    this.logger.info(this.toObject(message, context))
  }

  error(message: unknown, stackOrContext?: unknown, context?: unknown): void {
    const payload = this.toObject(message, context ?? stackOrContext)
    if (typeof stackOrContext === 'string' && context !== undefined) {
      payload.stack = stackOrContext
    }
    this.logger.error(payload)
  }

  warn(message: unknown, context?: unknown): void {
    this.logger.warn(this.toObject(message, context))
  }

  debug(message: unknown, context?: unknown): void {
    this.logger.debug(this.toObject(message, context))
  }

  verbose(message: unknown, context?: unknown): void {
    this.logger.trace(this.toObject(message, context))
  }

  fatal(message: unknown, context?: unknown): void {
    this.logger.fatal(this.toObject(message, context))
  }

  setLogLevels?(_levels: LogLevel[]): void {
    // Pino level is set at construction; NestJS-level filtering is a no-op here.
  }

  private toObject(message: unknown, context?: unknown): Record<string, unknown> {
    const ctx = typeof context === 'string' ? { context } : undefined
    if (typeof message === 'string') {
      return { msg: message, ...ctx }
    }
    if (message && typeof message === 'object') {
      return { ...(message as Record<string, unknown>), ...ctx }
    }
    return { msg: String(message), ...ctx }
  }
}
