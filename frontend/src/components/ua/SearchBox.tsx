'use client'

import { forwardRef } from 'react'
import { Search, X } from 'lucide-react'
import { cx } from './cx'

/**
 * An in-page search field (a list's own filter — the top bar has the global
 * one). Raised on paper, a soft fill inside a sheet; the clear button appears
 * once there is something to clear.
 */
export const SearchBox = forwardRef<
  HTMLInputElement,
  {
    value: string
    onChange: (value: string) => void
    placeholder: string
    /** Accessible name; defaults to the placeholder. */
    label?: string | undefined
    clearLabel: string
    className?: string | undefined
    id?: string | undefined
  }
>(function SearchBox({ value, onChange, placeholder, label, clearLabel, className, id }, ref) {
  return (
    <label className={cx('ua-searchbox', className)}>
      <Search size={18} aria-hidden="true" />
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault()
            onChange('')
          }
        }}
      />
      {value ? (
        <button type="button" className="ua-search-clear" aria-label={clearLabel} onClick={() => onChange('')}>
          <X size={16} aria-hidden="true" />
        </button>
      ) : null}
    </label>
  )
})
