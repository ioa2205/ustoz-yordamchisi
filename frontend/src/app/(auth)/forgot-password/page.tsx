'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ArrowRight, MailCheck, ShieldCheck } from 'lucide-react'
import { forgotPassword } from '@/features/auth/api'
import { AccountShell, type AccountAsideCopy } from '@/components/account/AccountShell'
import { Field } from '@/components/account/fields'

const schema = z.object({ email: z.string().email() })

type ForgotInput = z.infer<typeof schema>

export default function ForgotPasswordPage() {
  const t = useTranslations('auth')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const form = useForm<ForgotInput>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  async function onSubmit(values: ForgotInput) {
    // Deliberately ignore the result: telling the visitor whether the address
    // exists would turn this form into an account-enumeration oracle.
    await forgotPassword(values.email).catch(() => undefined)
    setSentTo(values.email)
  }

  const aside: AccountAsideCopy = {
    eyebrow: t('asides.forgot.eyebrow'),
    lead: t('asides.forgot.lead'),
    tail: t('asides.forgot.tail'),
    body: t('asides.forgot.body'),
    note: t('asides.forgot.note'),
    noteIcon: ShieldCheck,
  }

  if (sentTo) {
    return (
      <AccountShell
        variant="recovery"
        aside={aside}
        eyebrow={t('forgotEyebrow')}
        title={t('forgotSentTitle')}
        back={{ href: '/login', label: t('backToLogin') }}
      >
        <div className="uy-ac-result">
          <span className="uy-ac-result-mark" data-tone="ok" aria-hidden="true">
            <MailCheck size={26} />
          </span>
          <p className="uy-ac-sub" role="status">
            {t('forgotSentBody', { email: sentTo })}
          </p>
          <div className="uy-ac-result-actions">
            <Link href="/login" className="uy-btn uy-btn-block">
              {t('backToLogin')}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="uy-ac-restart"
              onClick={() => {
                setSentTo(null)
                form.reset()
              }}
            >
              {t('forgotRetry')}
            </button>
          </div>
        </div>
      </AccountShell>
    )
  }

  return (
    <AccountShell
      variant="recovery"
      aside={aside}
      eyebrow={t('forgotEyebrow')}
      title={t('forgotTitle')}
      subtitle={t('forgotSubtitle')}
      back={{ href: '/login', label: t('backToLogin') }}
    >
      <form className="uy-ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Field
          label={t('email')}
          type="email"
          autoComplete="email"
          placeholder={t('emailPlaceholder')}
          error={form.formState.errors.email ? t('emailInvalid') : undefined}
          {...form.register('email')}
        />
        <button
          type="submit"
          className="uy-btn uy-btn-block uy-ac-submit"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? t('sending') : t('sendReset')}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      <p className="uy-ac-note">
        <ShieldCheck size={15} aria-hidden="true" />
        {t('resetQueued')}
      </p>
      <p className="uy-ac-foot">
        {t('noEmailAccess')} <Link href="/contact">{t('contactUs')}</Link>
      </p>
    </AccountShell>
  )
}
