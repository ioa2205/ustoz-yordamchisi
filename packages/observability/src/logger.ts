import pino, { type Logger, type LoggerOptions } from 'pino'
import { trace } from '@opentelemetry/api'

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers.x-internal-token',
  'headers.authorization',
  'headers.cookie',
  'headers.x-internal-token',
  'authorization',
  'cookie',
  'token',
  'password',
  'passwordHash',
  'accessToken',
  'refreshToken',
  'sessionToken',
  'csrfToken',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.sessionToken',
  '*.csrfToken',
]

function productionTransport(name: string): LoggerOptions['transport'] | undefined {
  const host = process.env.GRAFANA_LOKI_URL
  if (process.env.NODE_ENV !== 'production' || !host) return undefined
  const username = process.env.GRAFANA_LOKI_USERNAME
  const password = process.env.GRAFANA_LOKI_API_KEY
  return {
    target: 'pino-loki',
    options: {
      host,
      labels: {
        service: name,
        environment: process.env.NODE_ENV,
      },
      ...(username && password
        ? { basicAuth: { username, password } }
        : {}),
      batching: { interval: 5, maxBufferSize: 10_000 },
    },
  }
}

export const createLogger = (name: string, options: LoggerOptions = {}): Logger => {
  const transport = options.transport ?? productionTransport(name)
  return pino({
    name,
    level: process.env.LOG_LEVEL ?? 'info',
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    base: { service: name },
    timestamp: pino.stdTimeFunctions.isoTime,
    mixin() {
      const span = trace.getActiveSpan()
      if (!span) return {}
      const { traceId, spanId } = span.spanContext()
      return { traceId, spanId }
    },
    ...options,
    ...(transport ? { transport } : {}),
  })
}
