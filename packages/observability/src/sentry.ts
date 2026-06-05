import * as Sentry from '@sentry/node'

export interface InitSentryOptions {
  serviceName: string
}

let initialized = false

export const initSentry = ({ serviceName }: InitSentryOptions): void => {
  if (initialized) return
  initialized = true
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    enabled: Boolean(process.env.SENTRY_DSN),
    environment: process.env.NODE_ENV ?? 'development',
    release: process.env.SENTRY_RELEASE,
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1,
    initialScope: {
      tags: { service: serviceName },
    },
  })
}
