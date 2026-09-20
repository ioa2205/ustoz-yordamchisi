'use client'

import {
  forwardRef,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

/**
 * Form controls for the account flow. They sit on open paper rather than inside
 * a sheet, so each one is a filled, raised block with no outline — the
 * elevation says "type here" and no hairline has to.
 *
 * Every field forwards its ref, so `{...form.register('email')}` from
 * react-hook-form works on them exactly as it did on the old `@app/ui` inputs.
 */

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string
  icon?: LucideIcon | undefined
  hint?: string | undefined
  error?: string | undefined
  /** Rendered on the label's baseline, e.g. the "forgot password?" link. */
  action?: ReactNode | undefined
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon: Icon, hint, error, action, id, ...rest },
  ref,
) {
  const generated = useId()
  const inputId = id ?? generated
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

  return (
    <div className="uy-ac-field">
      {action ? (
        <div className="uy-ac-label-row">
          <label className="uy-ac-label" htmlFor={inputId}>
            {label}
          </label>
          {action}
        </div>
      ) : (
        <label className="uy-ac-label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="uy-ac-control" data-icon={Icon ? 'true' : undefined}>
        {Icon ? <Icon size={18} className="uy-ac-lead-icon" aria-hidden="true" /> : null}
        <input
          ref={ref}
          id={inputId}
          className="uy-ac-input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          {...rest}
        />
      </div>
      {hint ? (
        <p className="uy-ac-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <span className="uy-ac-error" id={errorId} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
})

/**
 * Password field with a reveal toggle. The toggle is a real button with a
 * label that changes state, not an icon a screen reader has to guess at —
 * mistyping a password you cannot see is the most common way a sign-in fails.
 */
export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, 'type'>>(
  function PasswordField({ label, icon: Icon, hint, error, action, id, children, ...rest }, ref) {
    const t = useTranslations('auth')
    const [shown, setShown] = useState(false)
    const generated = useId()
    const inputId = id ?? generated
    const hintId = `${inputId}-hint`
    const errorId = `${inputId}-error`
    const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

    return (
      <div className="uy-ac-field">
        <label className="uy-ac-label" htmlFor={inputId}>
          {label}
        </label>
        <div
          className="uy-ac-control"
          data-icon={Icon ? 'true' : undefined}
          data-trailing="true"
        >
          {Icon ? <Icon size={18} className="uy-ac-lead-icon" aria-hidden="true" /> : null}
          <input
            ref={ref}
            id={inputId}
            type={shown ? 'text' : 'password'}
            className="uy-ac-input"
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy || undefined}
            {...rest}
          />
          <button
            type="button"
            className="uy-ac-reveal"
            onClick={() => setShown((value) => !value)}
            aria-label={shown ? t('hidePassword') : t('showPassword')}
            aria-pressed={shown}
          >
            {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        {action ? <div className="uy-ac-field-action">{action}</div> : null}
        {children}
        {hint ? (
          <p className="uy-ac-hint" id={hintId}>
            {hint}
          </p>
        ) : null}
        {error ? (
          <span className="uy-ac-error" id={errorId} role="alert">
            {error}
          </span>
        ) : null}
      </div>
    )
  },
)

/**
 * One-time code entry: one box per digit, as the concept shows.
 *
 * The boxes are real inputs so autofill can deliver an SMS code (the first
 * carries `autocomplete="one-time-code"`), and a code pasted into any box
 * spreads across all of them — people paste far more often than they type
 * these. Backspace on an empty box steps back, which is the behaviour that
 * makes a split field bearable to correct.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  disabled,
  length = 6,
  label,
  invalid,
}: {
  value: string
  onChange: (next: string) => void
  onComplete?: (() => void) | undefined
  disabled?: boolean | undefined
  length?: number
  label: string
  invalid?: boolean | undefined
}) {
  const t = useTranslations('auth')
  const boxes = useRef<(HTMLInputElement | null)[]>([])

  const focusBox = (index: number) => {
    const box = boxes.current[Math.max(0, Math.min(length - 1, index))]
    box?.focus()
    box?.select()
  }

  const commit = (next: string) => {
    onChange(next)
    if (next.length === length) onComplete?.()
  }

  // Clearing a digit closes the gap behind it, so the value is always a
  // compact run — exactly what deleting a character in one text field does.
  const setDigit = (index: number, digit: string) => {
    const chars = value.padEnd(length, ' ').split('')
    chars[index] = digit || ' '
    commit(chars.join('').replace(/\s/g, ''))
  }

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    event.preventDefault()
    commit(pasted)
    focusBox(pasted.length)
  }

  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !value[index]) {
      event.preventDefault()
      setDigit(index - 1, '')
      focusBox(index - 1)
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusBox(index - 1)
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusBox(index + 1)
    }
  }

  return (
    <div className="uy-ac-otp" role="group" aria-label={label}>
      {Array.from({ length }).map((_, index) => (
        <input
          key={index}
          ref={(node) => {
            boxes.current[index] = node
          }}
          value={value[index] ?? ''}
          onChange={(event) => {
            const digit = event.target.value.replace(/\D/g, '').slice(-1)
            setDigit(index, digit)
            if (digit) focusBox(index + 1)
          }}
          onKeyDown={onKeyDown(index)}
          onPaste={onPaste}
          onFocus={(event) => {
            // Never let focus land past the end of the code: a box with empty
            // boxes to its left would leave a hole in the middle of the digits.
            if (index > value.length) {
              focusBox(value.length)
              return
            }
            event.target.select()
          }}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={t('codeDigit', { index: index + 1, total: length })}
          aria-invalid={invalid ? true : undefined}
          disabled={disabled}
          maxLength={1}
        />
      ))}
    </div>
  )
}
