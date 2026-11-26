'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Problem } from '@/components/desk/States'
import { reportRouteError } from '@/components/errors/RouteError'

export default function ClassesError({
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
