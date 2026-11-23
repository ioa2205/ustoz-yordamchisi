'use client'

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from '@/lib/cx'
import { Tooltip } from './Tooltip'

export type IconButtonTone = 'ghost' | 'quiet' | 'primary' | 'danger'
export type IconButtonSize = 'sm' | 'md' | 'lg'

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Required accessible name used for both `aria-label` and the tooltip. */
  label: string
  icon: ReactNode
  tone?: IconButtonTone | undefined
  size?: IconButtonSize | undefined
  loading?: boolean | undefined
}

/** Circular icon-only button paired with a tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, tone = 'ghost', size = 'md', loading, className, type = 'button', disabled, ...rest },
  ref,
) {
  return (
    <Tooltip content={label}>
      <button
        ref={ref}
        type={type}
        aria-label={label}
        aria-busy={loading ? true : undefined}
        disabled={disabled || loading}
        className={cx('yd-icon-btn', className)}
        data-tone={tone === 'ghost' ? undefined : tone}
        data-size={size === 'md' ? undefined : size}
        {...rest}
      >
        {loading ? <Loader2 size={18} strokeWidth={1.75} className="yd-spin" aria-hidden="true" /> : icon}
      </button>
    </Tooltip>
  )
})
