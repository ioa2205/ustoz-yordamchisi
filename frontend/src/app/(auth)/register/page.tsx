'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Circle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { passwordRule } from '@app/zod-schemas/common/password'
import { AppButton, Form, Input, Label, Progress } from '@app/ui'
import { register as backendRegister } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'
import { AuthShell } from '@/components/auth/AuthShell'
import { GoogleButton } from '@/components/auth/GoogleButton'
import { AuthMethodTabs, type AuthMethod } from '@/components/auth/AuthMethodTabs'
import { PhoneAuthForm } from '@/components/auth/PhoneAuthForm'

const schema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: passwordRule,
})

type RegisterInput = z.infer<typeof schema>

export default function RegisterPage() {
  const t = useTranslations('auth')
  const router = useRouter()
  const [method, setMethod] = useState<AuthMethod>('email')
  const form = useForm<RegisterInput>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '' },
  })
  const password = form.watch('password')
  const checks = passwordChecks(password)
  const score = (checks.filter(Boolean).length / checks.length) * 100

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

  return (
    <AuthShell title={t('registerTitle')} subtitle={t('registerSubtitle')}>
      <div className="space-y-6">
        <AuthMethodTabs value={method} onChange={setMethod} />

        {method === 'email' ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">{t('fullName')}</Label>
                <Input id="fullName" autoComplete="name" {...form.register('fullName')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('email')}</Label>
                <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('password')}</Label>
                <Input id="password" type="password" autoComplete="new-password" {...form.register('password')} />
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{t('passwordStrength')}</span>
                    <span>{Math.round(score)}%</span>
                  </div>
                  <Progress value={score} />
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    {['length', 'lower', 'upper', 'digit', 'special'].map((key, index) => {
                      const ok = checks[index]
                      const Icon = ok ? CheckCircle2 : Circle
                      return (
                        <span key={key} className="flex items-center gap-1">
                          <Icon className={ok ? 'size-3 text-success' : 'size-3'} />
                          {t(`passwordChecks.${key}`)}
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
              {form.formState.errors.root?.message ? (
                <p role="alert" className="text-sm text-destructive">{form.formState.errors.root.message}</p>
              ) : null}
              <AppButton type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? t('creating') : t('createAccount')}
              </AppButton>
            </form>
          </Form>
        ) : (
          <PhoneAuthForm mode="register" redirectTo="/dashboard" />
        )}

        <div className="flex items-center gap-3 py-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          {t('or')}
          <span className="h-px flex-1 bg-border" />
        </div>
        <GoogleButton />
        <p className="pt-2 text-center text-sm text-muted-foreground">
          {t('hasAccount')}{' '}
          <Link href="/login" className="font-medium text-accent hover:underline">
            {t('login')}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}

function passwordChecks(value: string) {
  return [
    value.length >= 12,
    /[a-z]/.test(value),
    /[A-Z]/.test(value),
    /[0-9]/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ]
}
