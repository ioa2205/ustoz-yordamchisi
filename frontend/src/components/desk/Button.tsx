import Link from 'next/link'
import { forwardRef, type ButtonHTMLAttributes, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from '@/lib/cx'
import { Spark } from './Spark'

export type ButtonTone =
  | 'primary'
  | 'assist'
  | 'quiet'
  | 'ghost'
  | 'danger'
  | 'danger-solid'
  | 'text'

export type ButtonSize = 'sm' | 'md' | 'lg'

interface CommonProps {
  tone?: ButtonTone | undefined
  size?: ButtonSize | undefined
  block?: boolean | undefined
  icon?: ReactNode
  trailingIcon?: ReactNode
}

function dataProps({ tone, size, block }: Pick<CommonProps, 'tone' | 'size' | 'block'>) {
  return {
    'data-tone': tone,
    'data-size': size && size !== 'md' ? size : undefined,
    'data-block': block ? '' : undefined,
  }
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, CommonProps {
  /** Shows a spinner in place of the leading icon and marks the button busy. */
  loading?: boolean | undefined
}

/**
 * Primary interactive control for Yorug‘ Desk.
 * Tones: `primary`, `assist` (ink + amber spark), `quiet` (default), `ghost`, `danger`, `danger-solid`, `text`.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    tone,
    size,
    block,
    icon,
    trailingIcon,
    loading,
    className,
    children,
    type = 'button',
    disabled,
    ...rest
  },
  ref,
) {
  const lead = loading ? (
    <Loader2 size={16} strokeWidth={1.75} className="yd-spin" aria-hidden="true" />
  ) : tone === 'assist' ? (
    <>
      <Spark size="sm" />
      {icon}
    </>
  ) : (
    icon
  )

  return (
    <button
      ref={ref}
      type={type}
      className={cx('yd-btn', className)}
      disabled={disabled || loading}
      aria-busy={loading ? true : undefined}
      {...dataProps({ tone, size, block })}
      {...rest}
    >
      {lead}
      {children}
      {trailingIcon}
    </button>
  )
})

export type LinkButtonProps = Omit<ComponentPropsWithoutRef<typeof Link>, 'className'> &
  CommonProps & {
    className?: string | undefined
  }

export const LinkButton = forwardRef<HTMLAnchorElement, LinkButtonProps>(function LinkButton(
  { tone, size, block, icon, trailingIcon, className, children, prefetch = false, ...rest },
  ref,
) {
  return (
    <Link
      ref={ref}
      prefetch={prefetch}
      className={cx('yd-btn', className)}
      {...dataProps({ tone, size, block })}
      {...rest}
    >
      {tone === 'assist' ? (
        <>
          <Spark size="sm" />
          {icon}
        </>
      ) : (
        icon
      )}
      {children}
      {trailingIcon}
    </Link>
  )
})
