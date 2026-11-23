'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Icon } from '@/components/landing/kit'
import { passwordRule } from '@app/zod-schemas/common/password'
import { register as backendRegister } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'
import { AccountShell, type AccountWall } from '@/components/account/AccountShell'
import { RegisterScene, VerifyScene } from '@/components/account/scenes'
import { GoogleButton } from '@/components/account/GoogleButton'
import { MethodTabs, type AuthMethod } from '@/components/account/MethodTabs'
import { PhoneAuthForm, maskPhone, type PhoneStage } from '@/components/account/PhoneAuthForm'
import { Field, PasswordField } from '@/components/account/fields'
import { PasswordMeter } from '@/components/account/PasswordMeter'
import { routes } from '@/lib/routes'

const schema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: passwordRule,
})

type RegisterInput = z.infer<typeof schema>

const ASIDE_POINTS = ['free', 'noCard', 'languages'] as const

export default function RegisterPage() {
  const t = useTranslations('auth')
  const router = useRouter()
  const [method, setMethod] = useState<AuthMethod>('email')
  const [stage, setStage] = useState<PhoneStage>({ step: 'phone', phone: '' })
  const form = useForm<RegisterInput>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '' },
  })
  const password = form.watch('password')
  const verifying = method === 'phone' && stage.step === 'code'

  async function onSubmit(values: RegisterInput) {
    try {
      await backendRegister(values)
      // Establish the session right away so the new teacher flows straight into
      // onboarding (the app layout redirects incomplete profiles to /onboarding)
      // instead of bouncing through /login.
      const res = await signIn('credentials', {
        email: values.email,
        password: values.password,
        redirect: false,
      })
      if (res?.error) {
        // Account exists but auto-login failed — fall back to the login screen.
        router.push('/login')
        return
      }
      router.push(routes.today())
      router.refresh()
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : t('genericRegisterError'),
      })
    }
  }

  const registerWall: AccountWall = {
    lead: t('asides.register.lead'),
    tail: t('asides.register.tail'),
    points: ASIDE_POINTS.map((key) => t(`asides.register.points.${key}`)),
    note: t('asides.register.note'),
    noteIcon: 'spark',
    scene: <RegisterScene />,
  }
  const verifyWall: AccountWall = {
    lead: t('asides.verify.lead'),
    tail: t('asides.verify.tail'),
    body: t('asides.verify.body'),
    note: t('asides.verify.note'),
    noteIcon: 'clock',
    scene: <VerifyScene />,
    light: 'noon',
  }

  return (
    <AccountShell
      wide
      wall={verifying ? verifyWall : registerWall}
      kicker={verifying ? t('verifyEyebrow') : t('registerEyebrow')}
      title={verifying ? t('verifyTitle') : t('registerTitle')}
      subtitle={
        verifying ? t('codeSentTo', { phone: maskPhone(stage.phone) }) : t('registerSubtitle')
      }
    >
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
        <form className="ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <Field
            label={t('fullName')}
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            error={form.formState.errors.fullName ? t('nameRequired') : undefined}
            {...form.register('fullName')}
          />
          <Field
            label={t('email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            error={form.formState.errors.email ? t('emailInvalid') : undefined}
            {...form.register('email')}
          />
          <PasswordField
            label={t('password')}
            autoComplete="new-password"
            error={form.formState.errors.password ? t('passwordTooWeak') : undefined}
            {...form.register('password')}
          >
            <PasswordMeter value={password} />
          </PasswordField>
          {form.formState.errors.root?.message ? (
            <p role="alert" className="lp-notice">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <button
            type="submit"
            className="lp-btn lp-btn-ink lp-submit"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? t('creating') : t('createAccount')}
            <Icon name="arrow" className="lp-arr" />
          </button>
        </form>
      ) : (
        <PhoneAuthForm mode="register" redirectTo={routes.today()} onStageChange={setStage} />
      )}

      {verifying ? null : (
        <>
          <p className="ac-or">{t('or')}</p>
          <GoogleButton />
          <p className="ac-alt">
            {t('hasAccount')} <Link href="/login">{t('login')}</Link>
          </p>
          <p className="ac-terms">
            {t.rich('termsNote', {
              terms: (chunks) => <Link href="/terms">{chunks}</Link>,
              privacy: (chunks) => <Link href="/privacy">{chunks}</Link>,
            })}
          </p>
        </>
      )}
    </AccountShell>
  )
}
