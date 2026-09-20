'use client'

import { Suspense, useEffect } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react'
import { LanguageMenu } from '@/components/site/controls'

/**
 * Where Google drops the visitor on the way in. It is a hand-off, not a
 * destination — no side panel, no marketing — so it stays a single centred
 * line that either resolves itself or explains why it couldn't.
 */
export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<CallbackFrame><Working /></CallbackFrame>}>
      <CallbackFrame>
        <CallbackContent />
      </CallbackFrame>
    </Suspense>
  )
}

function CallbackFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="uy-ac uy-ac-solo" data-variant="utility">
      <header className="uy-ac-masthead">
        <Link href="/" className="uy-ac-wordmark" aria-label="Ustoz-Yordamchisi">
          Ustoz-Yordamchisi
        </Link>
        <div className="uy-ac-tools">
          <LanguageMenu />
        </div>
      </header>
      <div className="uy-ac-panel">
        <main className="uy-ac-body">
          <div className="uy-ac-col uy-ac-result">{children}</div>
        </main>
      </div>
    </div>
  )
}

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

  if (!failed) return <Working />

  const code = params.get('code')
  return (
    <>
      <span className="uy-ac-result-mark" data-tone="bad" aria-hidden="true">
        <AlertCircle size={26} />
      </span>
      <h1 className="uy-ac-title">{t('callbackError')}</h1>
      {code ? <p className="uy-ac-sub">{code}</p> : null}
      <div className="uy-ac-result-actions">
        <Link href="/login" className="uy-btn uy-btn-block">
          {t('login')}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </>
  )
}

function Working() {
  const t = useTranslations('auth')
  return (
    <>
      <span className="uy-ac-result-mark" aria-hidden="true">
        <Loader2 size={26} className="uy-spin" />
      </span>
      <h1 className="uy-ac-title" role="status">
        {t('callbackLoading')}
      </h1>
    </>
  )
}
