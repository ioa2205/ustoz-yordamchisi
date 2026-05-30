'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AppButton, Form, Input, Label } from '@app/ui'
import { forgotPassword } from '@/features/auth/api'
import { AuthShell } from '@/components/auth/AuthShell'

const schema = z.object({ email: z.string().email() })

export default function ForgotPasswordPage() {
  const t = useTranslations('auth')
  const [sent, setSent] = useState(false)
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  async function onSubmit(values: z.infer<typeof schema>) {
    await forgotPassword(values.email).catch(() => undefined)
    setSent(true)
  }

  return (
    <AuthShell title={t('forgotTitle')} subtitle={t('forgotSubtitle')}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">{t('email')}</Label>
            <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
          </div>
          {sent ? <p className="text-sm text-success">{t('resetQueued')}</p> : null}
          <AppButton type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? t('sending') : t('sendReset')}
          </AppButton>
          <p className="text-center text-sm text-muted-foreground">
            <Link href="/login" className="font-medium text-accent-700 hover:underline">
              {t('login')}
            </Link>
          </p>
        </form>
      </Form>
    </AuthShell>
  )
}
