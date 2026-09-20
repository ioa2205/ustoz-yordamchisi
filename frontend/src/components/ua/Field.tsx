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
import { cx } from './cx'

interface FieldContextValue {
  id: string
  describedBy: string | undefined
  invalid: boolean
}

const FieldContext = createContext<FieldContextValue | null>(null)

/**
 * A labelled control: label, the control (one of `Input`, `Select`,
 * `Textarea` below), then a hint or an error. The control picks up its id,
 * `aria-describedby` and `aria-invalid` from here, so a form only says what a
 * field is — never how its parts are wired.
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
  /** Shown instead of the hint, and marks the control invalid. */
  error?: ReactNode
  /** A fixed id when something outside needs to find the control. */
  id?: string | undefined
  /** A quiet "(ixtiyoriy)"-style note after the label. */
  optional?: ReactNode
  className?: string | undefined
  children: ReactNode
}) {
  const auto = useId()
  const controlId = id ?? `f${auto.replace(/:/g, '')}`
  const noteId = `${controlId}-note`
  const note = error || hint
  return (
    <FieldContext.Provider
      value={{ id: controlId, describedBy: note ? noteId : undefined, invalid: Boolean(error) }}
    >
      <div className={cx('ua-field', className)}>
        <label className="ua-label" htmlFor={controlId}>
          {label}
          {optional ? <small>{optional}</small> : null}
        </label>
        {children}
        {error ? (
          <p id={noteId} className="ua-error" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p id={noteId} className="ua-hint">
            {hint}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  )
}

function useControlProps<T extends { id?: string | undefined; 'aria-describedby'?: string | undefined; 'aria-invalid'?: unknown }>(
  props: T,
) {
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
  return <input ref={ref} className={cx('ua-input', className)} {...useControlProps(props)} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, ...props },
  ref,
) {
  return <select ref={ref} className={cx('ua-select', className)} {...useControlProps(props)} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cx('ua-textarea', className)} {...useControlProps(props)} />
  },
)
