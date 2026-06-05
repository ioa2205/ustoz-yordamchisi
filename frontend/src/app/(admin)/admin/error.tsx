'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@app/ui'
import { isApiError } from '@/lib/api/error'
import * as Sentry from '@sentry/nextjs'

/**
 * Admin-themed error boundary. Surfaces the API `requestId` so an operator can
 * quote it in an incident, with copy distinct from the public app.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations('admin')
  const requestId = isApiError(error) ? error.requestId : undefined

  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error('[admin] route error', error)
    Sentry.captureException(error, {
      tags: {
        errorCode: isApiError(error) ? error.code : 'ROUTE_ERROR',
        requestId: requestId ?? error.digest ?? 'unknown',
      },
      extra: { requestId: requestId ?? error.digest },
    })
  }, [error, requestId])

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <AlertTriangle className="size-10 text-red-600" aria-hidden />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{t('error.title')}</h1>
        <p className="max-w-md text-sm text-muted-foreground">{t('error.description')}</p>
      </div>
      {(requestId || error.digest) && (
        <code className="rounded bg-muted px-2 py-1 text-xs">
          {t('error.requestId')}: {requestId ?? error.digest}
        </code>
      )}
      <div className="flex gap-2">
        <Button onClick={reset}>{t('error.retry')}</Button>
        <Button asChild variant="outline">
          <Link href="/admin/overview">{t('error.backToOverview')}</Link>
        </Button>
      </div>
    </div>
  )
}
