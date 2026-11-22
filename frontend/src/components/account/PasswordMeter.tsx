'use client'

import { useTranslations } from 'next-intl'
import { Icon } from '@/components/landing/kit'

/**
 * The five rules `passwordRule` (shared zod schema) actually enforces. Showing
 * them as they are met turns a rejection into a checklist: the teacher can see
 * what is still missing instead of guessing after a failed submit.
 */
export const PASSWORD_RULES = [
  { key: 'length', test: (value: string) => value.length >= 12 },
  { key: 'lower', test: (value: string) => /[a-z]/.test(value) },
  { key: 'upper', test: (value: string) => /[A-Z]/.test(value) },
  { key: 'digit', test: (value: string) => /[0-9]/.test(value) },
  { key: 'special', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
] as const

/** 0–4, for a four-segment meter. */
export function passwordScore(value: string): number {
  if (!value) return 0
  const passed = PASSWORD_RULES.filter((rule) => rule.test(value)).length
  return [0, 1, 1, 2, 3, 4][passed] ?? 0
}

const STRENGTH_KEYS = ['weak', 'weak', 'fair', 'good', 'strong'] as const

/** Four segments that fill as the rules are met, then the rules as chips. */
export function PasswordMeter({ value }: { value: string }) {
  const t = useTranslations('auth')
  const score = passwordScore(value)

  return (
    <div className="ac-meter" data-score={score}>
      <div className="ac-meter-row">
        <span className="ac-meter-bars" aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <i key={index} data-on={index < score ? '' : undefined} />
          ))}
        </span>
        <span className="ac-meter-t">
          {t('passwordStrength')}
          {value ? <b>{t(`strength.${STRENGTH_KEYS[score]}`)}</b> : null}
        </span>
      </div>
      <ul className="ac-rules">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(value)
          return (
            <li key={rule.key} data-ok={ok ? '' : undefined}>
              <Icon name="check" />
              {t(`passwordChecks.${rule.key}`)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
