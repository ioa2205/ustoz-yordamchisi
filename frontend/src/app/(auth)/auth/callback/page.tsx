'use client'

import { Suspense, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { ErrorState, LoadingState } from '@app/ui'

function CallbackContent() {
  const t = useTranslations('auth')
  const params = useSearchParams()
  const router = useRouter()
  const failed = params.get('status') === 'error'

  useEffect(() => {
    if (!failed) {
      router.replace('/dashboard')
      router.refresh()
    }
  }, [failed, router])

  if (failed) {
    return (
      <ErrorState
        title={t('callbackError')}
        description={params.get('code') ?? undefined}
        onRetry={() => router.replace('/login')}
        retryLabel={t('login')}
      />
    )
  }
  return <LoadingState title={t('callbackLoading')} />
}

export default function AuthCallbackPage() {
  const t = useTranslations('auth')
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">
        <Suspense fallback={<LoadingState title={t('callbackLoading')} />}>
          <CallbackContent />
        </Suspense>
      </div>
    </main>
  )
}
