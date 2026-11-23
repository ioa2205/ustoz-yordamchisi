'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { verifyEmail } from '@/features/auth/api'
import { routes } from '@/lib/routes'
import { Icon } from '@/components/landing/kit'
import { AccountShell, type AccountWall } from '@/components/account/AccountShell'
import { LoginScene } from '@/components/account/scenes'

type VerifyStatus = 'verifying' | 'done' | 'invalid'

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifyEmailScreen status="verifying" />}>
      <VerifyEmailWithParams />
    </Suspense>
  )
}

function VerifyEmailWithParams() {
  const params = useSearchParams()
  const urlToken = params.get('token') ?? ''
  const [status, setStatus] = useState<VerifyStatus>(urlToken ? 'verifying' : 'invalid')
  const startedRef = useRef(false)

  useEffect(() => {
    // Verification tokens are single-use; guard against React Strict Mode double invocation.
    if (startedRef.current) return
    if (!urlToken) {
      setStatus('invalid')
      return
    }
    startedRef.current = true
    window.history.replaceState(null, '', '/verify-email')
    void verifyEmail(urlToken).then(
      () => setStatus('done'),
      () => setStatus('invalid'),
    )
  }, [urlToken])

  return <VerifyEmailScreen status={status} />
}

function VerifyEmailScreen({ status }: { status: VerifyStatus }) {
  const t = useTranslations('auth')
  const { data: session, status: sessionStatus } = useSession()
  const isSignedIn = sessionStatus === 'authenticated' && session?.error !== 'RefreshFailed'

  const wall: AccountWall = {
    lead: t('asides.emailVerify.lead'),
    tail: t('asides.emailVerify.tail'),
    body: t('asides.emailVerify.body'),
    note: t('asides.emailVerify.note'),
    noteIcon: 'shield',
    scene: <LoginScene />,
    light: 'morning',
  }

  const back = isSignedIn
    ? { href: routes.today(), label: t('emailVerifyOpenApp') }
    : { href: '/login', label: t('backToLogin') }

  if (status === 'verifying') {
    return (
      <AccountShell
        wall={wall}
        kicker={t('emailVerifyEyebrow')}
        title={t('emailVerifyLoadingTitle')}
        subtitle={<span role="status">{t('emailVerifyLoadingBody')}</span>}
      >
        <div className="ac-result">
          <span className="ac-mark ac-mark-wait" aria-hidden="true">
            <span className="lp-spin" />
          </span>
        </div>
      </AccountShell>
    )
  }

  if (status === 'done') {
    return (
      <AccountShell
        wall={wall}
        kicker={t('emailVerifyEyebrow')}
        title={t('emailVerifyDoneTitle')}
        subtitle={<span role="status">{t('emailVerifyDoneBody')}</span>}
        back={back}
        mark={{ icon: 'check', tone: 'ok' }}
      >
        <div className="ac-result">
          <Link href={isSignedIn ? routes.today() : '/login'} className="lp-btn lp-btn-ink lp-submit">
            {isSignedIn ? t('emailVerifyOpenApp') : t('login')}
            <Icon name="arrow" className="lp-arr" />
          </Link>
        </div>
      </AccountShell>
    )
  }

  return (
    <AccountShell
      wall={wall}
      kicker={t('emailVerifyEyebrow')}
      title={t('emailVerifyInvalidTitle')}
      subtitle={t('emailVerifyInvalidBody')}
      back={back}
      mark={{ icon: 'alert', tone: 'bad' }}
    >
      <div className="ac-result">
        <Link href={isSignedIn ? routes.today() : '/login'} className="lp-btn lp-btn-ink lp-submit">
          {isSignedIn ? t('emailVerifyOpenApp') : t('backToLogin')}
          <Icon name="arrow" className="lp-arr" />
        </Link>
      </div>
    </AccountShell>
  )
}
