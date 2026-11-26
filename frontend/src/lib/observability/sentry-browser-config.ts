import * as Sentry from '@sentry/nextjs'
import { scrubBreadcrumb, scrubEvent } from './sentry-scrub'

export const { addBreadcrumb, captureException, captureRouterTransitionStart } = Sentry

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_ENV,
  release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
  tracesSampleRate: 0.1,
  // Never attach IPs/headers by default, and scrub query strings (which can
  // carry student names/emails from search) + auth headers from everything we
  // send. See lib/observability/sentry-scrub.
  sendDefaultPii: false,
  beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
  beforeSend: (event) => scrubEvent(event),
})
