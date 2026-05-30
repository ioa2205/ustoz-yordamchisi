import type { ReactNode } from 'react'
import { Button, type ButtonProps } from '../primitives/button'
import { cn } from '../lib/cn'

export interface AppButtonProps extends ButtonProps {
  children?: ReactNode
  className?: string
  iconStart?: ReactNode
  iconEnd?: ReactNode
  intent?: 'primary' | 'secondary' | 'danger' | 'quiet'
}

export function AppButton({
  iconStart,
  iconEnd,
  intent,
  variant,
  className,
  children,
  ...props
}: AppButtonProps) {
  const resolvedVariant =
    variant ??
    (intent === 'secondary'
      ? 'secondary'
      : intent === 'danger'
        ? 'destructive'
        : intent === 'quiet'
          ? 'ghost'
          : 'default')
  return (
    <Button
      variant={resolvedVariant}
      className={cn('[&_svg]:size-4', className)}
      {...props}
    >
      {iconStart ? <span className="-ml-0.5 inline-flex">{iconStart}</span> : null}
      {children}
      {iconEnd ? <span className="-mr-0.5 inline-flex">{iconEnd}</span> : null}
    </Button>
  )
}
