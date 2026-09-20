'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { DropdownMenuPrimitive } from '@app/ui'
import { cx } from './cx'

/**
 * A small action menu (row "…", export, "create"). Radix handles focus,
 * typeahead and dismissal; the surface is the app's own.
 */
export function Menu({
  trigger,
  children,
  align = 'end',
  side = 'bottom',
  className,
  open,
  onOpenChange,
}: {
  /** Must be a single focusable element (rendered via `asChild`). */
  trigger: ReactNode
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  className?: string | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
}) {
  return (
    <DropdownMenuPrimitive.Root
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      <DropdownMenuPrimitive.Trigger asChild>{trigger}</DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={12}
          className={cx('ua-layer ua-pop', className)}
        >
          {children}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  )
}

export function MenuItem({
  icon,
  children,
  onSelect,
  tone,
  disabled,
  hint,
}: {
  icon?: ReactNode
  children: ReactNode
  onSelect?: (() => void) | undefined
  tone?: 'danger' | undefined
  disabled?: boolean | undefined
  /** Quiet text at the end of the row. */
  hint?: ReactNode
}) {
  return (
    <DropdownMenuPrimitive.Item
      className="ua-pop-item"
      data-tone={tone}
      {...(disabled ? { disabled: true } : {})}
      onSelect={() => onSelect?.()}
    >
      {icon}
      <span>{children}</span>
      {hint ? <small>{hint}</small> : null}
    </DropdownMenuPrimitive.Item>
  )
}

/** A link row inside a menu (client-side navigation). */
export function MenuLink({ icon, children, href }: { icon?: ReactNode; children: ReactNode; href: string }) {
  return (
    <DropdownMenuPrimitive.Item asChild className="ua-pop-item">
      <Link href={href}>
        {icon}
        <span>{children}</span>
      </Link>
    </DropdownMenuPrimitive.Item>
  )
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <DropdownMenuPrimitive.Label className="ua-pop-label">{children}</DropdownMenuPrimitive.Label>
}

/** Space between groups of items (no rule). */
export function MenuGap() {
  return <DropdownMenuPrimitive.Separator className="ua-pop-gap" />
}
