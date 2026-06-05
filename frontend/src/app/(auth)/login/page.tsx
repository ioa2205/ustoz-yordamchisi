'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AppButton, Form, Input, Label } from '@app/ui'
import { AuthShell } from '@/components/auth/AuthShell'
import { GoogleButton } from '@/components/auth/GoogleButton'
import { AuthMethodTabs, type AuthMethod } from '@/components/auth/AuthMethodTabs'
import { PhoneAuthForm } from '@/components/auth/PhoneAuthForm'
import { safeNext } from '@/lib/safe-next'

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

type LoginInput = z.infer<typeof schema>

function LoginForm() {
  const t = useTranslations('auth')
  const router = useRouter()
  const params = useSearchParams()
  // Sanitize `next` to a same-origin path so `?next=https://evil.com` can't turn
  // a successful login into an open redirect (phishing). See lib/safe-next.
  const next = safeNext(params.get('next'))
  // Auth.js redirects failed sign-ins here with `?error=...` (e.g. a Google
  // sign-in that collides with an existing password account). Surface a clear,
  // actionable message instead of leaving the user staring at a blank form.
  const oauthError = params.get('error') ? t('oauthSignInProblem') : null
  const [method, setMethod] = useState<AuthMethod>('email')
  const [error, setError] = useState<string | null>(null)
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

  return (
    <div className="space-y-6">
      {oauthError ? (
        <p role="alert" className="text-sm text-destructive">{oauthError}</p>
      ) : null}
      <AuthMethodTabs value={method} onChange={setMethod} />

      {method === 'email' ? (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t('email')}</Label>
              <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t('password')}</Label>
                <Link href="/forgot-password" className="text-xs font-medium text-accent hover:underline">
                  {t('forgotPassword')}
                </Link>
              </div>
              <Input id="password" type="password" autoComplete="current-password" {...form.register('password')} />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <AppButton type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? t('loggingIn') : t('login')}
            </AppButton>
          </form>
        </Form>
      ) : (
        <PhoneAuthForm mode="login" redirectTo={next} />
      )}

      <div className="flex items-center gap-3 py-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t('or')}
        <span className="h-px flex-1 bg-border" />
      </div>
      <GoogleButton />
      <p className="pt-2 text-center text-sm text-muted-foreground">
        {t('noAccount')}{' '}
        <Link href="/register" className="font-medium text-accent hover:underline">
          {t('createAccount')}
        </Link>
      </p>
    </div>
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
