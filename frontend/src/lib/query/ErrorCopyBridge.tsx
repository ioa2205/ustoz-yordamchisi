'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { setErrorCopy } from './error-copy'

/** Hands the query cache's failure toasts the active locale's wording. */
export function ErrorCopyBridge() {
  const t = useTranslations('common.errors')
  useEffect(() => {
    setErrorCopy({
      title: t('title'),
      body: t('body'),
      offline: t('offline'),
      forbidden: t('forbidden'),
      notFound: t('notFound'),
      invalid: t('invalid'),
      reference: String(t.raw('reference')),
    })
  }, [t])
  return null
}
