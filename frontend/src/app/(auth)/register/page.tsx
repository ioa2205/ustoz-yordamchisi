'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ArrowRight, Timer } from 'lucide-react'
import { passwordRule } from '@app/zod-schemas/common/password'
import { register as backendRegister } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'
import { AccountShell, type AccountAsideCopy } from '@/components/account/AccountShell'
import { GoogleButton } from '@/components/account/GoogleButton'
import { MethodTabs, type AuthMethod } from '@/components/account/MethodTabs'
import { PhoneAuthForm, maskPhone, type PhoneStage } from '@/components/account/PhoneAuthForm'
import { Field, PasswordField } from '@/components/account/fields'
import { PasswordMeter } from '@/components/account/PasswordMeter'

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
      router.push('/dashboard')
      router.refresh()
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : t('genericRegisterError'),
      })
    }
  }

  const registerAside: AccountAsideCopy = {
    eyebrow: t('asides.register.eyebrow'),
    lead: t('asides.register.lead'),
    tail: t('asides.register.tail'),
    body: t('asides.register.body'),
    points: ASIDE_POINTS.map((key) => t(`asides.register.points.${key}`)),
    note: t('asides.register.note'),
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
      wide
      variant={verifying ? 'verification' : 'sky-right'}
      aside={verifying ? verifyAside : registerAside}
      eyebrow={verifying ? t('verifyEyebrow') : t('registerEyebrow')}
      title={verifying ? t('verifyTitle') : t('registerTitle')}
      subtitle={
        verifying ? t('codeSentTo', { phone: maskPhone(stage.phone) }) : t('registerSubtitle')
      }
      back={{ href: '/', label: t('backToHome') }}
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
        <form className="uy-ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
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
            <p role="alert" className="uy-ac-error">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <button
            type="submit"
            className="uy-btn uy-btn-block uy-ac-submit"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? t('creating') : t('createAccount')}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
      ) : (
        <PhoneAuthForm mode="register" redirectTo="/dashboard" onStageChange={setStage} />
      )}

      {verifying ? null : (
        <>
          <p className="uy-ac-or">{t('or')}</p>
          <GoogleButton />
          <p className="uy-ac-foot">
            {t('hasAccount')} <Link href="/login">{t('login')}</Link>
          </p>
          <p className="uy-ac-terms">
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
