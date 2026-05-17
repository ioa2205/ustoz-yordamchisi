import pino, { type Logger, type LoggerOptions } from 'pino'

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'password',
  'passwordHash',
  'accessToken',
  'refreshToken',
  '*.password',
  '*.passwordHash',
  '*.accessToken',
  '*.refreshToken',
]

export const createLogger = (name: string, options: LoggerOptions = {}): Logger =>
  pino({
    name,
    level: process.env.LOG_LEVEL ?? 'info',
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    base: { service: name },
    timestamp: pino.stdTimeFunctions.isoTime,
    ...options,
  })
