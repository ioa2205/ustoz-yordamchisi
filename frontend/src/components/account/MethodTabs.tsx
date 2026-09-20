'use client'

import { useTranslations } from 'next-intl'

export type AuthMethod = 'email' | 'phone'

/**
 * Email or phone. Two real tabs — `aria-selected` carries the state, so the
 * choice is announced rather than inferred from a colour — over a recessed
 * track instead of a bordered box.
 */
export function MethodTabs({
  value,
  onChange,
}: {
  value: AuthMethod
  onChange: (next: AuthMethod) => void
}) {
  const t = useTranslations('auth')
  const tabs = [
    { key: 'email' as const, label: t('methodEmail') },
    { key: 'phone' as const, label: t('methodPhone') },
  ]

  return (
    <div role="tablist" aria-label={t('methodLabel')} className="uy-ac-methods">
      {tabs.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className="uy-ac-method"
        >
          {label}
        </button>
      ))}
    </div>
  )
}
