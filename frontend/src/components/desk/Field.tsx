'use client'

import {
  createContext,
  forwardRef,
  useContext,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { cx } from '@/lib/cx'

interface FieldContextValue {
  id: string
  describedBy: string | undefined
  invalid: boolean
}

const FieldContext = createContext<FieldContextValue | null>(null)

/**
 * Labelled form field wiring `id`, `aria-describedby` and `aria-invalid` into its child control.
 */
export function Field({
  label,
  hint,
  error,
  id,
  optional,
  className,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  id?: string | undefined
  optional?: ReactNode
  className?: string | undefined
  children: ReactNode
}) {
  const auto = useId()
  const controlId = id ?? `yd-f-${auto.replace(/:/g, '')}`
  const noteId = `${controlId}-note`
  const hasNote = Boolean(error || hint)

  return (
    <FieldContext.Provider
      value={{ id: controlId, describedBy: hasNote ? noteId : undefined, invalid: Boolean(error) }}
    >
      <div className={cx('yd-field', className)}>
        <label className="yd-label" htmlFor={controlId}>
          <span>{label}</span>
          {optional ? <small>{optional}</small> : null}
        </label>
        {children}
        {error ? (
          <p id={noteId} className="yd-error" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p id={noteId} className="yd-hint">
            {hint}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  )
}

function useControlProps<
  T extends { id?: string | undefined; 'aria-describedby'?: string | undefined; 'aria-invalid'?: unknown },
>(props: T) {
  const field = useContext(FieldContext)
  if (!field) return props
  return {
    ...props,
    id: props.id ?? field.id,
    'aria-describedby': props['aria-describedby'] ?? field.describedBy,
    'aria-invalid': props['aria-invalid'] ?? (field.invalid ? true : undefined),
  }
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cx('yd-input', className)} {...useControlProps(props)} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <span className="yd-select-wrap">
      <select ref={ref} className={cx('yd-select', className)} {...useControlProps(props)}>
        {children}
      </select>
      <ChevronDown size={16} strokeWidth={1.75} className="yd-select-chevron" aria-hidden="true" />
    </span>
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cx('yd-textarea', className)} {...useControlProps(props)} />
  },
)

export const SearchBox = forwardRef<
  HTMLInputElement,
  {
    value: string
    onChange: (value: string) => void
    placeholder: string
    label?: string | undefined
    clearLabel: string
    className?: string | undefined
    id?: string | undefined
  }
>(function SearchBox({ value, onChange, placeholder, label, clearLabel, className, id }, ref) {
  return (
    <label className={cx('yd-searchbox', className)}>
      <Search size={18} strokeWidth={1.75} aria-hidden="true" />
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
        <button
          type="button"
          className="yd-search-clear"
          aria-label={clearLabel}
          onClick={() => onChange('')}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      ) : null}
    </label>
  )
})
