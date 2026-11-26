'use client'

import { useEffect } from 'react'
import { isApiError } from '@/lib/api/error'
import { loadBrowserSentry } from '@/lib/observability/browser-sentry'
import { RouteProblem } from './RouteProblem'

/** Logs a route error and sends it to Sentry, tagged with the request id. */
export function reportRouteError(error: Error & { digest?: string }): void {
  console.error(error)
  const requestId = isApiError(error) ? error.requestId : error.digest
  void loadBrowserSentry()?.then((sentry) =>
    sentry?.captureException(error, {
      tags: {
        errorCode: isApiError(error) ? error.code : 'ROUTE_ERROR',
        requestId: requestId ?? 'unknown',
      },
      extra: { requestId },
    }),
  )
}

export function RouteError({
  error,
  reset,
  titleAs = 'h1',
}: {
  error: Error & { digest?: string }
  reset: () => void
  titleAs?: 'h1' | 'h2'
}) {
  useEffect(() => {
    reportRouteError(error)
  }, [error])

  const reference = isApiError(error) ? error.requestId : error.digest
  return <RouteProblem reset={reset} titleAs={titleAs} {...(reference ? { reference } : {})} />
}
