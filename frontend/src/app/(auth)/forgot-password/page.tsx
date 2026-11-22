'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { forgotPassword } from '@/features/auth/api'
import { Icon } from '@/components/landing/kit'
import { AccountShell, type AccountWall } from '@/components/account/AccountShell'
import { ForgotScene } from '@/components/account/scenes'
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

  // The email on the wall is addressed to whoever asked, once they have.
  const wall: AccountWall = {
    lead: t('asides.forgot.lead'),
    tail: t('asides.forgot.tail'),
    body: t('asides.forgot.body'),
    scene: <ForgotScene email={sentTo ?? undefined} />,
    light: 'evening',
  }
  const back = { href: '/login', label: t('backToLogin') }

  if (sentTo) {
    return (
      <AccountShell
        wall={wall}
        kicker={t('forgotEyebrow')}
        title={t('forgotSentTitle')}
        subtitle={<span role="status">{t('forgotSentBody', { email: sentTo })}</span>}
        back={back}
        mark={{ icon: 'mail', tone: 'ok' }}
      >
        <div className="ac-result">
          <Link href="/login" className="lp-btn lp-btn-ink lp-submit">
            {t('backToLogin')}
            <Icon name="arrow" className="lp-arr" />
          </Link>
          <button
            type="button"
            className="ac-restart"
            onClick={() => {
              setSentTo(null)
              form.reset()
            }}
          >
            {t('forgotRetry')}
          </button>
        </div>
      </AccountShell>
    )
  }

  return (
    <AccountShell
      wall={wall}
      kicker={t('forgotEyebrow')}
      title={t('forgotTitle')}
      subtitle={t('forgotSubtitle')}
      back={back}
    >
      <form className="ac-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Field
          label={t('email')}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t('emailPlaceholder')}
          error={form.formState.errors.email ? t('emailInvalid') : undefined}
          {...form.register('email')}
        />
        <button
          type="submit"
          className="lp-btn lp-btn-ink lp-submit"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? t('sending') : t('sendReset')}
          <Icon name="arrow" className="lp-arr" />
        </button>
      </form>
      <p className="ac-note">
        <Icon name="shield" />
        {t('resetQueued')}
      </p>
      <p className="ac-alt">
        {t('noEmailAccess')} <Link href="/contact">{t('contactUs')}</Link>
      </p>
    </AccountShell>
  )
}
