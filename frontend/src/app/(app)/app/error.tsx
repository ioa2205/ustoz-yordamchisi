'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Problem } from '@/components/desk'
import { reportRouteError } from '@/components/errors/RouteError'

/** Fallback boundary for every `/app` page, drawn in the desk's own look. */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations('app.states')

  useEffect(() => {
    reportRouteError(error)
  }, [error])

  return (
    <div className="yd-page-state">
      <Problem
        title={t('errorTitle')}
        body={
          <>
            {t('errorBody')}
            {error.digest ? (
              <>
                <br />
                <small>{t('reference', { id: error.digest })}</small>
              </>
            ) : null}
          </>
        }
        retryLabel={t('retry')}
        onRetry={reset}
      />
    </div>
  )
}
