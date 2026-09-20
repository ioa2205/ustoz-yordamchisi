import Link from 'next/link'
import { forwardRef, type ButtonHTMLAttributes, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from './cx'

export type ButtonTone = 'primary' | 'quiet' | 'ghost' | 'danger' | 'text'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface CommonProps {
  tone?: ButtonTone | undefined
  size?: ButtonSize | undefined
  /** Icon-only: square, and the label must come from `aria-label`. */
  iconOnly?: boolean | undefined
  block?: boolean | undefined
  icon?: ReactNode
}

function dataProps({ tone, size, iconOnly, block }: CommonProps) {
  return {
    'data-tone': tone,
    'data-size': size && size !== 'md' ? size : undefined,
    'data-icon': iconOnly ? '' : undefined,
    'data-block': block ? '' : undefined,
  }
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, CommonProps {
  /** Shows a spinner in place of the icon and marks the button busy. */
  busy?: boolean | undefined
}

/**
 * The app's one button. Tones: `primary` (indigo, one per view), `quiet`
 * (the default: raised on paper, a soft fill inside a sheet), `ghost`,
 * `danger`, `text`. No outlines anywhere.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { tone, size, iconOnly, block, icon, busy, className, children, type = 'button', disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('ua-btn', className)}
      disabled={disabled}
      aria-busy={busy ? true : undefined}
      {...dataProps({ tone, size, iconOnly, block })}
      {...rest}
    >
      {busy ? <Loader2 size={17} className="ua-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  )
})

export type LinkButtonProps = Omit<ComponentPropsWithoutRef<typeof Link>, 'className'> &
  CommonProps & { className?: string | undefined }

export const LinkButton = forwardRef<HTMLAnchorElement, LinkButtonProps>(function LinkButton(
  { tone, size, iconOnly, block, icon, className, children, ...rest },
  ref,
) {
  return (
    <Link
      ref={ref}
      className={cx('ua-btn', className)}
      {...dataProps({ tone, size, iconOnly, block })}
      {...rest}
    >
      {icon}
      {children}
    </Link>
  )
})
