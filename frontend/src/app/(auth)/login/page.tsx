'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AppButton, Button, Form, Input, Label } from '@app/ui'
import { googleUrl } from '@/features/auth/api'
import { AuthShell } from '@/components/auth/AuthShell'

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

type LoginInput = z.infer<typeof schema>

function LoginForm() {
  const t = useTranslations('auth')
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next') ?? '/dashboard'
  const [error, setError] = useState<string | null>(null)
  const [googlePending, setGooglePending] = useState(false)
  const form = useForm<LoginInput>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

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

  async function onGoogle() {
    setGooglePending(true)
    const result = await googleUrl().catch(() => null)
    if (result?.authUrl) window.location.href = result.authUrl
    else setGooglePending(false)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t('email')}</Label>
          <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t('password')}</Label>
            <Link href="/forgot-password" className="text-xs font-medium text-accent-700 hover:underline">
              {t('forgotPassword')}
            </Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" {...form.register('password')} />
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <AppButton type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t('loggingIn') : t('login')}
        </AppButton>
        <Button type="button" variant="outline" className="w-full" onClick={onGoogle} disabled={googlePending}>
          {t('continueGoogle')}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t('noAccount')}{' '}
          <Link href="/register" className="font-medium text-accent-700 hover:underline">
            {t('createAccount')}
          </Link>
        </p>
      </form>
    </Form>
  )
}

export default function LoginPage() {
  const t = useTranslations('auth')
  return (
    <AuthShell title={t('loginTitle')} subtitle={t('loginSubtitle')}>
      <Suspense fallback={<p className="text-sm text-muted-foreground">{t('loggingIn')}</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  )
}
