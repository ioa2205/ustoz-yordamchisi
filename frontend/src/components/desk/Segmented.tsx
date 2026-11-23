'use client'

import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from '@/lib/cx'

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  count?: number | undefined
  icon?: ReactNode
  ariaLabel?: string | undefined
  controls?: string | undefined
}

/**
 * Single choice out of a compact set (`radiogroup` default, or `tabs` when switching panels).
 * Supports arrow keys, Home and End.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  kind = 'radio',
  fill = false,
  className,
  idPrefix,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<SegmentedOption<T>>
  label: string
  kind?: 'radio' | 'tabs' | undefined
  fill?: boolean | undefined
  className?: string | undefined
  idPrefix?: string | undefined
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (options.length === 0) return
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let next: number | null = null
    if (event.key in keys) next = (current + keys[event.key]! + options.length) % options.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    if (next === null) return
    event.preventDefault()
    const option = options[next]
    if (!option) return
    onChange(option.value)
    refs.current[next]?.focus()
  }

  const isTabs = kind === 'tabs'

  return (
    <div
      className={cx('yd-seg', className)}
      role={isTabs ? 'tablist' : 'radiogroup'}
      aria-label={label}
      data-fill={fill ? '' : undefined}
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node
            }}
            type="button"
            role={isTabs ? 'tab' : 'radio'}
            id={isTabs && idPrefix ? `${idPrefix}-${option.value}` : undefined}
            aria-selected={isTabs ? selected : undefined}
            aria-checked={isTabs ? undefined : selected}
            aria-controls={isTabs ? option.controls : undefined}
            aria-label={option.ariaLabel}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
          >
            {option.icon}
            <span>{option.label}</span>
            {typeof option.count === 'number' ? <span className="yd-seg-count">{option.count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
