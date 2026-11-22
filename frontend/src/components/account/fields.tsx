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
import { useTranslations } from 'next-intl'
import { cx } from '@/lib/cx'
import { Icon, type IconName } from '@/components/landing/kit'

/**
 * Form controls for the account flow, drawn like the landing's contact form:
 * a tinted well with no outline, which turns white with a sky ring on focus
 * and red-washed when it holds an error.
 *
 * Every field forwards its ref, so `{...form.register('email')}` from
 * react-hook-form works on them directly.
 */

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string
  icon?: IconName | undefined
  hint?: string | undefined
  error?: string | undefined
  /** Rendered on the label's baseline, e.g. the "forgot password?" link. */
  action?: ReactNode | undefined
}

function describedBy(...ids: (string | false | undefined)[]) {
  return ids.filter(Boolean).join(' ') || undefined
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon, hint, error, action, id, ...rest },
  ref,
) {
  const generated = useId()
  const inputId = id ?? generated
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`

  return (
    <div className="lp-in-f ac-field">
      <div className="ac-label-row">
        <label htmlFor={inputId}>{label}</label>
        {action}
      </div>
      <div className={cx('ac-control', icon && 'ac-has-icon')}>
        {icon ? <Icon name={icon} className="ac-lead" /> : null}
        <input
          ref={ref}
          id={inputId}
          className="lp-in"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(error && errorId, hint && hintId)}
          {...rest}
        />
      </div>
      {hint ? (
        <p className="ac-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <span className="lp-err" id={errorId} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
})

/**
 * Password field with a reveal toggle. The toggle is a real button whose name
 * changes with its state; the name is visually hidden text rather than an
 * `aria-label`, so "find the field labelled Password" still finds one field.
 */
export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, 'type'>>(
  function PasswordField({ label, icon, hint, error, action, id, children, ...rest }, ref) {
    const t = useTranslations('auth')
    const [shown, setShown] = useState(false)
    const generated = useId()
    const inputId = id ?? generated
    const hintId = `${inputId}-hint`
    const errorId = `${inputId}-error`

    return (
      <div className="lp-in-f ac-field">
        <div className="ac-label-row">
          <label htmlFor={inputId}>{label}</label>
          {action}
        </div>
        <div className={cx('ac-control', 'ac-has-reveal', icon && 'ac-has-icon')}>
          {icon ? <Icon name={icon} className="ac-lead" /> : null}
          <input
            ref={ref}
            id={inputId}
            type={shown ? 'text' : 'password'}
            className="lp-in"
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(error && errorId, hint && hintId)}
            {...rest}
          />
          <button
            type="button"
            className="ac-reveal"
            onClick={() => setShown((value) => !value)}
            aria-pressed={shown}
          >
            <Icon name={shown ? 'eyeOff' : 'eye'} />
            <span className="lp-sr">{shown ? t('hidePassword') : t('showPassword')}</span>
          </button>
        </div>
        {children}
        {hint ? (
          <p className="ac-hint" id={hintId}>
            {hint}
          </p>
        ) : null}
        {error ? (
          <span className="lp-err" id={errorId} role="alert">
            {error}
          </span>
        ) : null}
      </div>
    )
  },
)

/**
 * One-time code entry: one box per digit.
 *
 * The boxes are real inputs so autofill can deliver an SMS code (the first
 * carries `autocomplete="one-time-code"`), and a code pasted into any box
 * spreads across all of them. Backspace on an empty box steps back.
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
    <div className="ac-otp" role="group" aria-label={label}>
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
          className="lp-num"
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
