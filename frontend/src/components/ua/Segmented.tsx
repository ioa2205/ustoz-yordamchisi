'use client'

import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx'

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  /** A small count after the label ("Faol sinflar 4"). */
  count?: number | undefined
  icon?: ReactNode
  /** Accessible name when the label alone is not enough. */
  ariaLabel?: string | undefined
  /** `tabs` only: the id of the panel this tab shows. */
  controls?: string | undefined
}

/**
 * One choice out of a few, as a row of capsules. `radio` (the default) is for
 * filters; `tabs` is for switching between panels. Arrow keys move the
 * choice, as the ARIA patterns for both expect.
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
  /** Accessible name of the group. */
  label: string
  kind?: 'radio' | 'tabs'
  /** Stretch to the full width, options sharing it equally. */
  fill?: boolean
  className?: string | undefined
  /** `tabs` only: tab ids become `${idPrefix}-${value}`. */
  idPrefix?: string | undefined
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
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
      className={cx('ua-seg', className)}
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
            {option.label}
            {typeof option.count === 'number' ? <span className="ua-count">{option.count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
