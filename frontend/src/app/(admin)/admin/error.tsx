'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@app/ui'
import { isApiError } from '@/lib/api/error'
import { CopyId } from '@/features/admin/components/CopyId'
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
      <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" aria-hidden />
      </span>
      <div className="space-y-1">
        <h1 className="font-display text-xl font-medium tracking-[-0.01em]">{t('error.title')}</h1>
        <p className="max-w-md text-sm text-muted-foreground">{t('error.description')}</p>
      </div>
      {(requestId || error.digest) && (
        <div className="rounded-md border border-border bg-secondary/60 px-3 py-2">
          <CopyId
            value={(requestId ?? error.digest) as string}
            display={`${t('error.requestId')}: ${requestId ?? error.digest}`}
            copyLabel={t('audit.copyRequestId')}
          />
        </div>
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
