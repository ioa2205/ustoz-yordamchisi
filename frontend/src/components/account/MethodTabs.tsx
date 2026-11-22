'use client'

import { useRef, type KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'

export type AuthMethod = 'email' | 'phone'

const METHODS: AuthMethod[] = ['email', 'phone']

/**
 * Email or phone. Two real tabs — `aria-selected` carries the state, so the
 * choice is announced rather than inferred from a colour — drawn as the
 * landing's segmented control: a tinted track with a white, raised choice.
 * Arrow keys move between them, as a tablist should.
 */
export function MethodTabs({
  value,
  onChange,
}: {
  value: AuthMethod
  onChange: (next: AuthMethod) => void
}) {
  const t = useTranslations('auth')
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const labels: Record<AuthMethod, string> = {
    email: t('methodEmail'),
    phone: t('methodPhone'),
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + METHODS.length) % METHODS.length
    const method = METHODS[next]
    if (!method) return
    onChange(method)
    refs.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label={t('methodLabel')} className="ac-methods">
      {METHODS.map((key, index) => (
        <button
          key={key}
          ref={(node) => {
            refs.current[index] = node
          }}
          type="button"
          role="tab"
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className="ac-method"
        >
          {labels[key]}
        </button>
      ))}
    </div>
  )
}
