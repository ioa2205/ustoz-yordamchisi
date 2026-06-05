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
  // When `asChild` is used, the underlying Radix `Slot` requires *exactly one*
  // child (it throws `React.Children.only` when `Children.count > 1`, and
  // `count` includes `null` placeholders). Emitting `{null}{children}{null}`
  // therefore breaks every `asChild` button. Build the child list without null
  // siblings so a plain `<AppButton asChild><Link/></AppButton>` passes a single
  // element through to the Slot.
  const content =
    iconStart || iconEnd ? (
      <>
        {iconStart ? <span className="-ml-0.5 inline-flex">{iconStart}</span> : null}
        {children}
        {iconEnd ? <span className="-mr-0.5 inline-flex">{iconEnd}</span> : null}
      </>
    ) : (
      children
    )
  return (
    <Button
      variant={resolvedVariant}
      className={cn('[&_svg]:size-4', className)}
      {...props}
    >
      {content}
    </Button>
  )
}
