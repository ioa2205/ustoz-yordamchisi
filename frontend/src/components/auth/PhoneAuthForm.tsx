'use client'

import { useEffect, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AppButton, Button, Input, Label } from '@app/ui'
import { phoneStart } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'

const E164 = /^\+[1-9]\d{6,14}$/
const RESEND_SECONDS = 45

/**
 * Normalize a user-typed number to E.164. Bare local numbers are assumed
 * Uzbek (+998); anything already prefixed with + or a country code is kept.
 */
function toE164(raw: string): string {
  const trimmed = raw.replace(/[\s()-]/g, '')
  if (trimmed.startsWith('+')) return '+' + trimmed.slice(1).replace(/\D/g, '')
  const digits = trimmed.replace(/\D/g, '')
  if (digits.startsWith('998')) return '+' + digits
  return '+998' + digits
}

interface PhoneAuthFormProps {
  /** 'register' collects a name for first-time accounts; 'login' does not. */
  mode: 'login' | 'register'
  /** Where to go after a successful sign-in. */
  redirectTo: string
}

export function PhoneAuthForm({ mode, redirectTo }: PhoneAuthFormProps) {
  const t = useTranslations('auth')
  const router = useRouter()
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  const e164 = toE164(phone)

  async function sendCode() {
    setError(null)
    if (!E164.test(e164)) {
      setError(t('phoneInvalid'))
      return
    }
    if (mode === 'register' && fullName.trim().length < 2) {
      setError(t('nameRequired'))
      return
    }
    setPending(true)
    try {
      await phoneStart(e164)
      setStep('code')
      setCooldown(RESEND_SECONDS)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('phoneSendFailed'))
    } finally {
      setPending(false)
    }
  }

  async function verify() {
    setError(null)
    if (!/^\d{6}$/.test(code)) {
      setError(t('codeInvalid'))
      return
    }
    setPending(true)
    const result = await signIn('phone', {
      phoneE164: e164,
      code,
      fullName: mode === 'register' ? fullName.trim() : '',
      redirect: false,
    })
    setPending(false)
    if (!result || result.error) {
      setError(mode === 'login' ? t('phoneLoginFailed') : t('phoneVerifyFailed'))
      return
    }
    router.push(redirectTo)
    router.refresh()
  }

  if (step === 'phone') {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void sendCode()
        }}
        className="space-y-4"
      >
        {mode === 'register' ? (
          <div className="space-y-2">
            <Label htmlFor="phoneFullName">{t('fullName')}</Label>
            <Input
              id="phoneFullName"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="phone">{t('phoneLabel')}</Label>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t('phonePlaceholder')}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t('phoneHint')}</p>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AppButton type="submit" className="w-full" disabled={pending}>
          {pending ? t('sendingCode') : t('sendCode')}
        </AppButton>
      </form>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void verify()
      }}
      className="space-y-4"
    >
      <p className="text-sm text-muted-foreground">
        {t('codeSentTo', { phone: e164 })}{' '}
        <button
          type="button"
          onClick={() => {
            setStep('phone')
            setCode('')
            setError(null)
          }}
          className="font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          {t('changePhone')}
        </button>
      </p>
      <div className="space-y-2">
        <Label htmlFor="code">{t('codeLabel')}</Label>
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder={t('codePlaceholder')}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="text-center text-lg tracking-[0.4em]"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <AppButton type="submit" className="w-full" disabled={pending}>
        {pending ? t('verifying') : t('verifyContinue')}
      </AppButton>
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        disabled={cooldown > 0 || pending}
        onClick={() => void sendCode()}
      >
        {cooldown > 0 ? t('resendIn', { seconds: cooldown }) : t('resendCode')}
      </Button>
    </form>
  )
}
