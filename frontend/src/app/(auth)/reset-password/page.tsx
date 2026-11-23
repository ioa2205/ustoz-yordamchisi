'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { passwordRule } from '@app/zod-schemas/common/password'
import { resetPassword } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'
import { Icon } from '@/components/landing/kit'
import { AccountShell, type AccountWall } from '@/components/account/AccountShell'
import { ResetScene } from '@/components/account/scenes'
import { PasswordField } from '@/components/account/fields'
import { PasswordMeter } from '@/components/account/PasswordMeter'

const schema = z
  .object({ newPassword: passwordRule, confirm: z.string() })
  .refine((values) => values.newPassword === values.confirm, {
    path: ['confirm'],
    message: 'mismatch',
  })

type ResetInput = z.infer<typeof schema>

export default function ResetPasswordPage() {
  // Keep the form state mounted while search params resolve so `useSearchParams`
  // streaming does not flash the invalid-token view before hydration.
  return (
    <Suspense fallback={<ResetScreen token="" loading />}>
      <ResetWithParams />
    </Suspense>
  )
}

function ResetWithParams() {
  const params = useSearchParams()
  const urlToken = params.get('token') ?? ''
  const [token, setToken] = useState(urlToken)

  useEffect(() => {
    if (!urlToken) return
    setToken((prev) => prev || urlToken)
    window.history.replaceState(null, '', '/reset-password')
  }, [urlToken])

  return <ResetScreen token={token} />
}

function ResetScreen({ token, loading = false }: { token: string; loading?: boolean }) {
  const t = useTranslations('auth')
  const [status, setStatus] = useState<'form' | 'done' | 'invalid'>('form')
  const form = useForm<ResetInput>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', confirm: '' },
  })
  const password = form.watch('newPassword')

  async function onSubmit(values: ResetInput) {
    try {
      await resetPassword({ token, password: values.newPassword })
      setStatus('done')
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.code !== 'VALIDATION_ERROR') {
        setStatus('invalid')
        return
      }
      form.setError('root', {
        message: err instanceof ApiError ? err.message : t('resetFailed'),
      })
    }
  }

  const wall: AccountWall = {
    lead: t('asides.reset.lead'),
    tail: t('asides.reset.tail'),
    body: t('asides.reset.body'),
    note: t('asides.reset.note'),
    noteIcon: 'shield',
    scene: <ResetScene />,
    light: 'evening',
  }
  const back = { href: '/login', label: t('backToLogin') }

  if (status === 'done') {
    return (
      <AccountShell
        wall={wall}
        kicker={t('resetEyebrow')}
        title={t('resetDoneTitle')}
        subtitle={<span role="status">{t('resetDoneBody')}</span>}
        back={back}
        mark={{ icon: 'key', tone: 'ok' }}
      >
        <div className="ac-result">
          <Link href="/login" className="lp-btn lp-btn-ink lp-submit">
            {t('login')}
            <Icon name="arrow" className="lp-arr" />
          </Link>
        </div>
      </AccountShell>
    )
  }

  // Missing, expired, or already-used tokens cannot be recovered here, so
  // point straight to requesting a new link.
  if ((!loading && !token) || status === 'invalid') {
    return (
      <AccountShell
        wall={wall}
        kicker={t('resetEyebrow')}
        title={t('resetInvalidTitle')}
        subtitle={t('resetInvalidBody')}
        back={back}
        mark={{ icon: 'alert', tone: 'bad' }}
      >
        <div className="ac-result">
          <Link href="/forgot-password" className="lp-btn lp-btn-ink lp-submit">
            {t('sendReset')}
            <Icon name="arrow" className="lp-arr" />
          </Link>
        </div>
      </AccountShell>
    )
  }

  return (
    <AccountShell
      wall={wall}
      kicker={t('resetEyebrow')}
      title={t('resetTitle')}
      subtitle={t('resetSubtitle')}
      back={back}
    >
      <form className="ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <PasswordField
          label={t('newPassword')}
          autoComplete="new-password"
          error={form.formState.errors.newPassword ? t('passwordTooWeak') : undefined}
          {...form.register('newPassword')}
        >
          <PasswordMeter value={password} />
        </PasswordField>
        <PasswordField
          label={t('confirmPassword')}
          autoComplete="new-password"
          error={form.formState.errors.confirm ? t('passwordMismatch') : undefined}
          {...form.register('confirm')}
        />
        {form.formState.errors.root?.message ? (
          <p role="alert" className="lp-notice">
            {form.formState.errors.root.message}
          </p>
        ) : null}
        <button
          type="submit"
          className="lp-btn lp-btn-ink lp-submit"
          disabled={loading || form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? t('saving') : t('resetPassword')}
          <Icon name="arrow" className="lp-arr" />
        </button>
      </form>
      <p className="ac-note">
        <Icon name="info" />
        {t('resetSignOutNote')}
      </p>
    </AccountShell>
  )
}
