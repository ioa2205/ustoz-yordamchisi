'use client'

import { useEffect, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight, Check } from 'lucide-react'
import { phoneStart } from '@/features/auth/api'
import { ApiError } from '@/lib/api/error'
import { Field, CodeInput } from './fields'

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

/**
 * Hide the middle of the number when we read it back. It is enough for the
 * teacher to recognise which phone they gave us, and not enough for anyone
 * reading over their shoulder to write it down.
 */
export function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '')
  if (digits.length < 8) return e164
  const last4 = digits.slice(-4)
  const tail = `••• ${last4.slice(0, 2)} ${last4.slice(2)}`
  // Uzbek numbers group as +998 90 ... — worth special-casing, since nearly
  // every number here is one.
  if (digits.startsWith('998') && digits.length === 12) {
    return `+998 ${digits.slice(3, 5)} ${tail}`
  }
  return `+${digits.slice(0, digits.length - 7)} ${tail}`
}

export type PhoneStage = { step: 'phone' | 'code'; phone: string }

interface PhoneAuthFormProps {
  /** 'register' collects a name for first-time accounts; 'login' does not. */
  mode: 'login' | 'register'
  /** Where to go after a successful sign-in. */
  redirectTo: string
  /**
   * Reported so the page can swap its heading and side panel when the flow
   * moves to the code — verification is its own screen in the concept, not a
   * second form stacked under the same title.
   */
  onStageChange?: ((stage: PhoneStage) => void) | undefined
}

export function PhoneAuthForm({ mode, redirectTo, onStageChange }: PhoneAuthFormProps) {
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

  function moveTo(next: 'phone' | 'code') {
    setStep(next)
    onStageChange?.({ step: next, phone: e164 })
  }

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
      moveTo('code')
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
        className="uy-ac-form"
        onSubmit={(event) => {
          event.preventDefault()
          void sendCode()
        }}
      >
        {mode === 'register' ? (
          <Field
            label={t('fullName')}
            id="phone-full-name"
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        ) : null}
        <Field
          label={t('phoneLabel')}
          id="phone-number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder={t('phonePlaceholder')}
          hint={t('phoneHint')}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        {error ? (
          <p role="alert" className="uy-ac-error">
            {error}
          </p>
        ) : null}
        <button type="submit" className="uy-btn uy-btn-block uy-ac-submit" disabled={pending}>
          {pending ? t('sendingCode') : t('sendCode')}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
    )
  }

  return (
    <>
      <VerifySteps />
      <form
        className="uy-ac-form"
        onSubmit={(event) => {
          event.preventDefault()
          void verify()
        }}
      >
        <CodeInput
          value={code}
          onChange={setCode}
          label={t('codeLabel')}
          disabled={pending}
          invalid={!!error}
        />
        {error ? (
          <p role="alert" className="uy-ac-error">
            {error}
          </p>
        ) : null}
        <button type="submit" className="uy-btn uy-btn-block uy-ac-submit" disabled={pending}>
          {pending ? t('verifying') : t('verifyContinue')}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      <p className="uy-ac-resend">
        {t('resendPrompt')}{' '}
        <button type="button" disabled={cooldown > 0 || pending} onClick={() => void sendCode()}>
          {cooldown > 0 ? t('resendIn', { seconds: cooldown }) : t('resendCode')}
        </button>
      </p>
      <button
        type="button"
        className="uy-ac-restart"
        onClick={() => {
          setCode('')
          setError(null)
          moveTo('phone')
        }}
      >
        {t('changePhone')}
      </button>
    </>
  )
}

/** Number → code → in. Shown only once the code has been sent, when there is
 *  actually a middle step to be in the middle of. */
function VerifySteps() {
  const t = useTranslations('auth')
  const steps = [
    { key: 'phone', state: 'done' },
    { key: 'verify', state: 'current' },
    { key: 'ready', state: 'todo' },
  ] as const

  return (
    <ol className="uy-ac-steps">
      {steps.map((item, index) => (
        <li
          key={item.key}
          data-state={item.state}
          aria-current={item.state === 'current' ? 'step' : undefined}
        >
          <b aria-hidden="true">
            {item.state === 'done' ? <Check size={14} strokeWidth={3} /> : index + 1}
          </b>
          {t(`steps.${item.key}`)}
        </li>
      ))}
    </ol>
  )
}
