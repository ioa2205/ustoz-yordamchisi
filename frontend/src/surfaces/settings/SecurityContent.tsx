'use client'

import { useId, useState, type FormEvent } from 'react'
import { Check, Circle, LogOut } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { PASSWORD_RULES } from '@/components/account/PasswordMeter'
import { Button, Field, Input, Note } from '@/components/desk'
import { SettingsCard } from './SettingsCard'

export type PasswordRestriction = 'impersonating' | 'noPasswordGoogle' | 'noPasswordPhone'
export type PasswordError = PasswordRestriction | 'wrongCurrent' | 'rulesUnmet' | 'tooMany' | 'passwordError'
type FieldErrors = Partial<Record<'current' | 'next' | 'confirm' | 'form', string | undefined>>

export function SecurityContent({
  restriction,
  changing,
  loggingOut,
  onChangePassword,
  onSignInAgain,
  onLogoutEverywhere,
}: {
  restriction: PasswordRestriction | null
  changing: boolean
  loggingOut: boolean
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<PasswordError | null>
  onSignInAgain: () => void
  onLogoutEverywhere: () => void
}) {
  const t = useTranslations('app.settings.security')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [changed, setChanged] = useState(false)
  const rulesId = useId()

  function clearError(key: keyof FieldErrors) {
    setErrors((previous) => ({ ...previous, [key]: undefined, form: undefined }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (changing || restriction) return

    const found: FieldErrors = {}
    if (!current) found.current = t('currentRequired')
    if (!PASSWORD_RULES.every((rule) => rule.test(next))) found.next = t('rulesUnmet')
    else if (next === current) found.next = t('sameAsOld')
    if (!found.next && again !== next) found.confirm = t('mismatch')
    setErrors(found)
    if (Object.keys(found).length) return

    const error = await onChangePassword(current, next)
    if (error) {
      if (error === 'wrongCurrent') setErrors({ current: t(error) })
      else if (error === 'rulesUnmet') setErrors({ next: t(error) })
      else setErrors({ form: t(error) })
      return
    }

    setCurrent('')
    setNext('')
    setAgain('')
    setChanged(true)
  }

  let passwordContent
  if (changed) {
    passwordContent = (
      <>
        <div role="status">
          <Note tone="success" title={t('changedTitle')}>{t('changedBody')}</Note>
        </div>
        <div className="yd-settings-actions">
          <Button tone="primary" onClick={onSignInAgain}>{t('signInAgain')}</Button>
        </div>
      </>
    )
  } else if (restriction) {
    passwordContent = <Note>{t(restriction)}</Note>
  } else {
    passwordContent = (
      <form className="yd-settings-form yd-settings-password" onSubmit={(event) => void submit(event)} noValidate>
        <Field label={t('currentPassword')} error={errors.current}>
          <Input
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value)
              clearError('current')
            }}
          />
        </Field>
        <div className="yd-settings-control">
          <Field label={t('newPassword')} error={errors.next}>
            <Input
              type="password"
              autoComplete="new-password"
              {...(!errors.next ? { 'aria-describedby': rulesId } : {})}
              value={next}
              onChange={(event) => {
                setNext(event.target.value)
                clearError('next')
              }}
            />
          </Field>
          <ul className="yd-settings-rules" id={rulesId}>
            {PASSWORD_RULES.map((rule) => {
              const passed = rule.test(next)
              const Icon = passed ? Check : Circle
              return (
                <li key={rule.key} data-passed={passed ? '' : undefined}>
                  <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
                  {t(`passwordChecks.${rule.key}`)}
                </li>
              )
            })}
          </ul>
        </div>
        <Field label={t('confirmPassword')} error={errors.confirm}>
          <Input
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(event) => {
              setAgain(event.target.value)
              clearError('confirm')
            }}
          />
        </Field>
        {errors.form ? <p className="yd-error" role="alert">{errors.form}</p> : null}
        <div className="yd-settings-actions">
          <Button type="submit" tone="primary" loading={changing}>{t('change')}</Button>
        </div>
      </form>
    )
  }

  return (
    <>
      <SettingsCard title={t('passwordTitle')}>{passwordContent}</SettingsCard>
      <SettingsCard title={t('sessionsTitle')} sub={t('sessionsSub')}>
        <div className="yd-settings-actions">
          <Button
            tone="danger"
            icon={<LogOut size={17} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onLogoutEverywhere}
            loading={loggingOut}
          >
            {t('logoutAll')}
          </Button>
        </div>
      </SettingsCard>
    </>
  )
}
