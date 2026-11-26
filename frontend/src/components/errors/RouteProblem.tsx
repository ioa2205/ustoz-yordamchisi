'use client'

import { useTranslations } from 'next-intl'
import { Problem } from '@/components/desk/States'

export function RouteProblem({
  reset,
  reference,
  titleAs = 'h1',
}: {
  reset: () => void
  reference?: string
  titleAs?: 'h1' | 'h2'
}) {
  const t = useTranslations('app.states')
  return (
    <Problem
      {...(titleAs === 'h1' ? { className: 'yd-route-problem' } : {})}
      titleAs={titleAs}
      title={t('errorTitle')}
      body={
        <>
          {t('errorBody')}
          {reference ? <span className="yd-route-reference">{t('reference', { id: reference })}</span> : null}
        </>
      }
      retryLabel={t('retry')}
      onRetry={reset}
    />
  )
}
