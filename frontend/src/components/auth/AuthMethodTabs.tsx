'use client'

import { Mail, Phone } from 'lucide-react'
import { useTranslations } from 'next-intl'

export type AuthMethod = 'email' | 'phone'

/**
 * Segmented control switching the auth forms between email and phone. A quiet,
 * editorial pill row consistent with the marketing chrome — semantic tokens
 * only, visible focus rings, AA contrast in both themes.
 */
export function AuthMethodTabs({
  value,
  onChange,
}: {
  value: AuthMethod
  onChange: (next: AuthMethod) => void
}) {
  const t = useTranslations('auth')
  const tabs: { key: AuthMethod; label: string; Icon: typeof Mail }[] = [
    { key: 'email', label: t('methodEmail'), Icon: Mail },
    { key: 'phone', label: t('methodPhone'), Icon: Phone },
  ]

  return (
    <div
      role="tablist"
      aria-label={t('methodLabel')}
      className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-secondary/50 p-1"
    >
      {tabs.map(({ key, label, Icon }) => {
        const active = value === key
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? 'bg-card text-foreground shadow-[var(--shadow-panel)]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        )
      })}
    </div>
  )
}
