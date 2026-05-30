'use client'

import { useEffect } from 'react'
import { ErrorState, PageContainer } from '@app/ui'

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
