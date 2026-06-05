'use client'

import { useEffect } from 'react'
import { ErrorState, PageContainer } from '@app/ui'
import * as Sentry from '@sentry/nextjs'
import { isApiError } from '@/lib/api/error'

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
    console.error(error)
    const requestId = isApiError(error) ? error.requestId : error.digest
    Sentry.captureException(error, {
      tags: {
        errorCode: isApiError(error) ? error.code : 'ROUTE_ERROR',
        requestId: requestId ?? 'unknown',
      },
      extra: { requestId },
    })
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
