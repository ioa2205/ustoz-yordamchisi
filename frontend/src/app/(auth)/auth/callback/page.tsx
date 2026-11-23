'use client'

import { Suspense, useEffect, type ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { Icon, Logo } from '@/components/landing/kit'
import { LangSwitch } from '@/components/landing/LandingHeader'
import { MorningLight } from '@/components/landing/SunLight'
import { routes } from '@/lib/routes'
import { safeNext } from '@/lib/safe-next'

/**
 * Where Google drops the visitor on the way in. It is a hand-off, not a
 * destination — no form, no marketing — so it is one card on the lit wall that
 * either resolves itself or explains why it couldn't.
 */
export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <CallbackFrame>
          <Working />
        </CallbackFrame>
      }
    >
      <CallbackFrame>
        <CallbackContent />
      </CallbackFrame>
    </Suspense>
  )
}

function CallbackFrame({ children }: { children: ReactNode }) {
  return (
    <div className="ac-solo">
      <MorningLight id="cb" />
      <header className="ac-top">
        <Logo />
        <LangSwitch />
      </header>
      <main id="main" className="ac-solo-main">
        <div className="ac-solo-card">{children}</div>
      </main>
    </div>
  )
}

function CallbackContent() {
  const t = useTranslations('auth')
  const params = useSearchParams()
  const router = useRouter()
  const failed = params.get('status') === 'error'
  const next = safeNext(params.get('next'), routes.today())

  useEffect(() => {
    if (!failed) {
      router.replace(next)
      router.refresh()
    }
  }, [failed, next, router])

  if (!failed) return <Working />

  const code = params.get('code')
  return (
    <>
      <span className="ac-mark" data-tone="bad" aria-hidden="true">
        <Icon name="alert" />
      </span>
      <h1 className="ac-solo-t">{t('callbackError')}</h1>
      {code ? <p className="ac-sub">{code}</p> : null}
      <Link href="/login" className="lp-btn lp-btn-ink lp-submit">
        {t('login')}
        <Icon name="arrow" className="lp-arr" />
      </Link>
    </>
  )
}

function Working() {
  const t = useTranslations('auth')
  return (
    <>
      <span className="ac-mark ac-mark-wait" aria-hidden="true">
        <span className="lp-spin" />
      </span>
      <h1 className="ac-solo-t" role="status">
        {t('callbackLoading')}
      </h1>
    </>
  )
}
