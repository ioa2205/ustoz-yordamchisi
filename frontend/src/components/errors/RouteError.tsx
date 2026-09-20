'use client'

import { useEffect } from 'react'
import { ErrorState, PageContainer } from '@app/ui'
import * as Sentry from '@sentry/nextjs'
import { isApiError } from '@/lib/api/error'

/** Logs a route error and sends it to Sentry, tagged with the request id. */
export function reportRouteError(error: Error & { digest?: string }): void {
  console.error(error)
  const requestId = isApiError(error) ? error.requestId : error.digest
  Sentry.captureException(error, {
    tags: {
      errorCode: isApiError(error) ? error.code : 'ROUTE_ERROR',
      requestId: requestId ?? 'unknown',
    },
    extra: { requestId },
  })
}

export function RouteError({
  error,
  reset,
  title = 'Something went wrong',
}: {
  error: Error & { digest?: string }
  reset: () => void
  title?: string
}) {
  useEffect(() => {
    reportRouteError(error)
  }, [error])

  return (
    <PageContainer>
      <ErrorState
        title={title}
        description={error.message}
        reference={error.digest ?? 'unavailable'}
        onRetry={reset}
      />
    </PageContainer>
  )
}
