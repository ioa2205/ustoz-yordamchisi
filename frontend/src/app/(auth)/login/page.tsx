'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AlertCircle, ArrowRight, ShieldCheck, Timer } from 'lucide-react'
import { AccountShell, type AccountAsideCopy } from '@/components/account/AccountShell'
import { GoogleButton } from '@/components/account/GoogleButton'
import { MethodTabs, type AuthMethod } from '@/components/account/MethodTabs'
import { PhoneAuthForm, maskPhone, type PhoneStage } from '@/components/account/PhoneAuthForm'
import { Field, PasswordField } from '@/components/account/fields'
import { safeNext } from '@/lib/safe-next'

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

type LoginInput = z.infer<typeof schema>

export default function LoginPage() {
  // The search params only carry a redirect target and an OAuth error, so the
  // page renders perfectly well without them — the fallback is the real screen
  // in its default state rather than a spinner.
  return (
    <Suspense fallback={<LoginScreen next="/dashboard" oauthError={false} />}>
      <LoginWithParams />
    </Suspense>
  )
}

function LoginWithParams() {
  const params = useSearchParams()
  return (
    <LoginScreen
      // Sanitize `next` to a same-origin path so `?next=https://evil.com` can't
      // turn a successful login into an open redirect (phishing).
      next={safeNext(params.get('next'))}
      // Auth.js redirects failed sign-ins here with `?error=...` (e.g. a Google
      // sign-in that collides with an existing password account).
      oauthError={!!params.get('error')}
    />
  )
}

function LoginScreen({ next, oauthError }: { next: string; oauthError: boolean }) {
  const t = useTranslations('auth')
  const router = useRouter()
  const [method, setMethod] = useState<AuthMethod>('email')
  const [stage, setStage] = useState<PhoneStage>({ step: 'phone', phone: '' })
  const [error, setError] = useState<string | null>(null)
  const form = useForm<LoginInput>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  // Once a code is on its way, verification owns the screen: heading, side
  // panel and all. It is a different question from "how do you want to sign in".
  const verifying = method === 'phone' && stage.step === 'code'

  async function onSubmit(values: LoginInput): Promise<void> {
    setError(null)
    const result = await signIn('credentials', {
      email: values.email,
      password: values.password,
      redirect: false,
    })
    if (!result || result.error) {
      setError(t('invalidCredentials'))
      return
    }
    router.push(next)
    router.refresh()
  }

  const loginAside: AccountAsideCopy = {
    eyebrow: t('asides.login.eyebrow'),
    lead: t('asides.login.lead'),
    tail: t('asides.login.tail'),
    body: t('asides.login.body'),
    note: t('asides.login.note'),
    noteIcon: ShieldCheck,
  }
  const verifyAside: AccountAsideCopy = {
    eyebrow: t('asides.verify.eyebrow'),
    lead: t('asides.verify.lead'),
    tail: t('asides.verify.tail'),
    body: t('asides.verify.body'),
    note: t('asides.verify.note'),
    noteIcon: Timer,
  }

  return (
    <AccountShell
      variant={verifying ? 'verification' : 'sky-left'}
      aside={verifying ? verifyAside : loginAside}
      eyebrow={verifying ? t('verifyEyebrow') : t('loginEyebrow')}
      title={verifying ? t('verifyTitle') : t('loginTitle')}
      subtitle={
        verifying ? t('codeSentTo', { phone: maskPhone(stage.phone) }) : t('loginSubtitle')
      }
      back={{ href: '/', label: t('backToHome') }}
    >
      {oauthError ? (
        <p role="alert" className="uy-notice uy-notice-error" style={{ marginBottom: 22 }}>
          <AlertCircle size={18} aria-hidden="true" />
          <span>{t('oauthSignInProblem')}</span>
        </p>
      ) : null}

      {verifying ? null : (
        <MethodTabs
          value={method}
          onChange={(nextMethod) => {
            setMethod(nextMethod)
            setStage({ step: 'phone', phone: '' })
          }}
        />
      )}

      {method === 'email' ? (
        <form className="uy-ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <Field
            label={t('email')}
            type="email"
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            error={form.formState.errors.email ? t('emailInvalid') : undefined}
            {...form.register('email')}
          />
          <PasswordField
            label={t('password')}
            autoComplete="current-password"
            action={
              <Link href="/forgot-password" className="uy-ac-mini-link">
                {t('forgotPassword')}
              </Link>
            }
            {...form.register('password')}
          />
          {error ? (
            <p role="alert" className="uy-ac-error">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            className="uy-btn uy-btn-block uy-ac-submit"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? t('loggingIn') : t('login')}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
      ) : (
        <PhoneAuthForm mode="login" redirectTo={next} onStageChange={setStage} />
      )}

      {verifying ? null : (
        <>
          <p className="uy-ac-or">{t('or')}</p>
          <GoogleButton />
          <p className="uy-ac-foot">
            {t('noAccount')} <Link href="/register">{t('createAccount')}</Link>
          </p>
        </>
      )}
    </AccountShell>
  )
}
