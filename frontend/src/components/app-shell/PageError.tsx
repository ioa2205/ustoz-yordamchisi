'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { reportRouteError } from '@/components/errors/RouteError'

/**
 * Error boundary body for a rebuilt page: one calm card in the page's own
 * language, a retry, and the reference support will ask for. The raw error
 * message stays in the logs — it is written for developers, not teachers.
 */
export function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations('common.pageError')

  useEffect(() => {
    reportRouteError(error)
  }, [error])

  return (
    <div className="ua-page">
      <section className="ua-card ua-page-error" role="alert">
        <div className="ua-empty">
          <span className="ua-empty-mark" aria-hidden="true">
            <TriangleAlert size={22} />
          </span>
          <h1>{t('title')}</h1>
          <p>{t('body')}</p>
          <button type="button" className="ua-retry" onClick={reset}>
            <RotateCw size={16} aria-hidden="true" />
            {t('retry')}
          </button>
          {error.digest ? <small>{t('reference', { id: error.digest })}</small> : null}
        </div>
      </section>
    </div>
  )
}
