'use client'

import { useState, type FormEvent } from 'react'
import { signOut } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { Check, CheckCircle2, Info, LogOut } from 'lucide-react'
import { Button, Field, Input, Note, useConfirm } from '@/components/ua'
import { PASSWORD_RULES } from '@/components/account/PasswordMeter'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { useImpersonationContext } from '@/features/admin/impersonation/use-impersonation'
import { useChangePassword, useLogoutAll } from '@/features/users/hooks/useAccountSecurity'
import { useMe } from '@/features/users/hooks/useMe'
import { isApiError } from '@/lib/api/error'

type Errors = { [K in 'current' | 'next' | 'confirm' | 'form']?: string | undefined }

/**
 * The password, and signing out everywhere. Both end every session of the
 * account (the server revokes them), so both finish by sending the teacher
 * to sign in again — said up front, not discovered later.
 */
export function SecuritySettings() {
  const t = useTranslations('settings.security')
  const common = useTranslations('common')
  const confirm = useConfirm()
  const logoutAll = useLogoutAll()

  async function onLogoutAll() {
    const ok = await confirm({
      title: t('logoutAllTitle'),
      body: t('logoutAllBody'),
      confirmLabel: t('logoutAllConfirm'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
      tone: 'danger',
    })
    if (!ok) return
    const ended = await logoutAll.mutateAsync().then(
      () => true,
      () => false,
    )
    // The server has ended every session, this one included; end it here too.
    if (ended) void signOut({ callbackUrl: '/login' })
  }

  return (
    <>
      <PasswordCard />
      <SettingsCard title={t('sessionsTitle')} sub={t('sessionsSub')} index={1}>
        <div>
          <Button icon={<LogOut size={18} aria-hidden="true" />} onClick={() => void onLogoutAll()} busy={logoutAll.isPending}>
            {t('logoutAll')}
          </Button>
        </div>
      </SettingsCard>
    </>
  )
}

function PasswordCard() {
  const t = useTranslations('settings.security')
  const auth = useTranslations('auth')
  const common = useTranslations('common')
  const impersonating = useImpersonationContext() !== null
  const provider = useMe().data?.user.authProvider
  const change = useChangePassword()

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [done, setDone] = useState(false)

  const rulesMet = PASSWORD_RULES.every((rule) => rule.test(next))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {}
    if (!current) found.current = t('currentRequired')
    if (!rulesMet) found.next = t('rulesUnmet')
    else if (next === current) found.next = t('sameAsOld')
    if (!found.next && again !== next) found.confirm = t('mismatch')
    setErrors(found)
    if (Object.keys(found).length > 0) return

    try {
      await change.mutateAsync({ currentPassword: current, newPassword: next })
      setDone(true)
    } catch (error) {
      if (isApiError(error) && error.status === 401) setErrors({ current: t('wrongCurrent') })
      else if (isApiError(error) && error.status === 429) setErrors({ form: t('tooMany') })
      else if (isApiError(error) && error.status === 403) setErrors({ form: t('impersonating') })
      else if (isApiError(error) && error.status === 400 && provider && provider !== 'EMAIL') {
        setErrors({ form: t(provider === 'GOOGLE' ? 'noPasswordGoogle' : 'noPasswordPhone') })
      } else if (isApiError(error) && (error.status === 400 || error.status === 422)) {
        setErrors({ next: t('rulesUnmet') })
      } else {
        setErrors({ form: `${common('errors.title')}. ${common('errors.body')}` })
      }
    }
  }

  let body
  if (done) {
    body = (
      <>
        <Note tone="ok" icon={<CheckCircle2 size={18} aria-hidden="true" />}>
          <b>{t('changedTitle')}</b>
          <p>{t('changedBody')}</p>
        </Note>
        <div className="ua-form-actions" data-start="">
          <Button tone="primary" onClick={() => void signOut({ callbackUrl: '/login' })}>
            {t('signInAgain')}
          </Button>
        </div>
      </>
    )
  } else if (impersonating) {
    body = <Note icon={<Info size={18} aria-hidden="true" />}>{t('impersonating')}</Note>
  } else if (provider === 'GOOGLE' || provider === 'PHONE') {
    body = (
      <Note icon={<Info size={18} aria-hidden="true" />}>
        {t(provider === 'GOOGLE' ? 'noPasswordGoogle' : 'noPasswordPhone')}
      </Note>
    )
  } else {
    body = (
      <form className="ua-form" onSubmit={onSubmit} noValidate style={{ maxWidth: 480 }}>
        <div className="ua-form-grid">
          <Field label={t('currentPassword')} error={errors.current}>
            <Input
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => {
                setCurrent(e.target.value)
                if (errors.current) setErrors((prev) => ({ ...prev, current: undefined }))
              }}
            />
          </Field>
          <Field label={t('newPassword')} error={errors.next}>
            <Input
              type="password"
              autoComplete="new-password"
              value={next}
              aria-describedby={errors.next ? undefined : 'pw-rules'}
              onChange={(e) => {
                setNext(e.target.value)
                if (errors.next) setErrors((prev) => ({ ...prev, next: undefined }))
              }}
            />
            <ul id="pw-rules" className="ua-checks">
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(next)
                return (
                  <li key={rule.key} className="ua-check" data-ok={ok ? '' : undefined}>
                    <i aria-hidden="true">
                      <Check size={11} strokeWidth={3} />
                    </i>
                    {auth(`passwordChecks.${rule.key}`)}
                  </li>
                )
              })}
            </ul>
          </Field>
          <Field label={t('confirmPassword')} error={errors.confirm}>
            <Input
              type="password"
              autoComplete="new-password"
              value={again}
              onChange={(e) => {
                setAgain(e.target.value)
                if (errors.confirm) setErrors((prev) => ({ ...prev, confirm: undefined }))
              }}
            />
          </Field>
        </div>
        {errors.form ? (
          <p className="ua-error ua-form-error" role="alert">
            {errors.form}
          </p>
        ) : null}
        <div className="ua-form-actions" data-start="">
          <Button tone="primary" type="submit" busy={change.isPending} disabled={change.isPending}>
            {t('change')}
          </Button>
        </div>
      </form>
    )
  }

  return (
    <SettingsCard
      title={t('passwordTitle')}
      sub={done || impersonating || provider === 'GOOGLE' || provider === 'PHONE' ? undefined : t('passwordSub')}
    >
      {body}
    </SettingsCard>
  )
}
