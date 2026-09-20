'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AlertCircle, ArrowRight, KeyRound, ShieldCheck } from 'lucide-react'
import { passwordRule } from '@app/zod-schemas/common/password'
import { resetPassword } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'
import { AccountShell, type AccountAsideCopy } from '@/components/account/AccountShell'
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
  // Nothing on this page renders differently while the params are unknown —
  // the link is either valid or it isn't, and that check happens on the client.
  return (
    <Suspense fallback={<ResetScreen email="" token="" />}>
      <ResetWithParams />
    </Suspense>
  )
}

function ResetWithParams() {
  const params = useSearchParams()
  return <ResetScreen email={params.get('email') ?? ''} token={params.get('token') ?? ''} />
}

function ResetScreen({ email, token }: { email: string; token: string }) {
  const t = useTranslations('auth')
  const [done, setDone] = useState(false)
  const form = useForm<ResetInput>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', confirm: '' },
  })
  const password = form.watch('newPassword')

  async function onSubmit(values: ResetInput) {
    try {
      await resetPassword({ email, token, newPassword: values.newPassword })
      setDone(true)
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : t('resetFailed'),
      })
    }
  }

  const aside: AccountAsideCopy = {
    eyebrow: t('asides.reset.eyebrow'),
    lead: t('asides.reset.lead'),
    tail: t('asides.reset.tail'),
    body: t('asides.reset.body'),
    note: t('asides.reset.note'),
    noteIcon: ShieldCheck,
  }

  // A reset link that arrived without its two halves cannot be recovered from
  // this screen, so say so and point at the one action that helps.
  if (!email || !token) {
    return (
      <AccountShell
        variant="recovery"
        aside={aside}
        eyebrow={t('resetEyebrow')}
        title={t('resetInvalidTitle')}
        back={{ href: '/login', label: t('backToLogin') }}
      >
        <div className="uy-ac-result">
          <span className="uy-ac-result-mark" data-tone="bad" aria-hidden="true">
            <AlertCircle size={26} />
          </span>
          <p className="uy-ac-sub">{t('resetInvalidBody')}</p>
          <div className="uy-ac-result-actions">
            <Link href="/forgot-password" className="uy-btn uy-btn-block">
              {t('sendReset')}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/login" className="uy-ac-restart">
              {t('backToLogin')}
            </Link>
          </div>
        </div>
      </AccountShell>
    )
  }

  if (done) {
    return (
      <AccountShell
        variant="recovery"
        aside={aside}
        eyebrow={t('resetEyebrow')}
        title={t('resetDoneTitle')}
        back={{ href: '/login', label: t('backToLogin') }}
      >
        <div className="uy-ac-result">
          <span className="uy-ac-result-mark" data-tone="ok" aria-hidden="true">
            <KeyRound size={26} />
          </span>
          <p className="uy-ac-sub" role="status">
            {t('resetDoneBody')}
          </p>
          <div className="uy-ac-result-actions">
            <Link href="/login" className="uy-btn uy-btn-block">
              {t('login')}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </AccountShell>
    )
  }

  return (
    <AccountShell
      variant="recovery"
      aside={aside}
      eyebrow={t('resetEyebrow')}
      title={t('resetTitle')}
      subtitle={t('resetSubtitle')}
      back={{ href: '/login', label: t('backToLogin') }}
    >
      <form className="uy-ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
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
          <p role="alert" className="uy-ac-error">
            {form.formState.errors.root.message}
          </p>
        ) : null}
        <button
          type="submit"
          className="uy-btn uy-btn-block uy-ac-submit"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? t('saving') : t('resetPassword')}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      <p className="uy-ac-note">
        <ShieldCheck size={15} aria-hidden="true" />
        {t('resetSignOutNote')}
      </p>
    </AccountShell>
  )
}
