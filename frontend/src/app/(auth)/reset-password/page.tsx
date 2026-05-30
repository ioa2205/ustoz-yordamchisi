'use client'

import { Suspense } from 'react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { passwordRule } from '@app/zod-schemas/common/password'
import { AppButton, Form, Input, Label } from '@app/ui'
import { resetPassword } from '@/features/auth/api'
import { AuthShell } from '@/components/auth/AuthShell'

const schema = z.object({ newPassword: passwordRule })

function ResetForm() {
  const t = useTranslations('auth')
  const params = useSearchParams()
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '' },
  })

  async function onSubmit(values: z.infer<typeof schema>) {
    await resetPassword({
      email: params.get('email') ?? '',
      token: params.get('token') ?? '',
      newPassword: values.newPassword,
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="newPassword">{t('newPassword')}</Label>
          <Input id="newPassword" type="password" autoComplete="new-password" {...form.register('newPassword')} />
        </div>
        <AppButton type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {t('resetPassword')}
        </AppButton>
      </form>
    </Form>
  )
}

export default function ResetPasswordPage() {
  const t = useTranslations('auth')
  return (
    <AuthShell title={t('resetTitle')} subtitle={t('resetSubtitle')}>
      <Suspense fallback={<p className="text-sm text-muted-foreground">{t('callbackLoading')}</p>}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  )
}
