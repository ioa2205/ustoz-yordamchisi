'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { DropdownMenuPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'

/** Action dropdown menu whose portal content carries `.yd`. */
export function Menu({
  trigger,
  children,
  align = 'end',
  side = 'bottom',
  className,
  open,
  defaultOpen,
  onOpenChange,
  modal = false,
}: {
  trigger: ReactNode
  children: ReactNode
  align?: 'start' | 'center' | 'end' | undefined
  side?: 'top' | 'bottom' | 'left' | 'right' | undefined
  className?: string | undefined
  open?: boolean | undefined
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  modal?: boolean | undefined
}) {
  return (
    <DropdownMenuPrimitive.Root
      modal={modal}
      {...(open === undefined ? {} : { open })}
      {...(defaultOpen === undefined ? {} : { defaultOpen })}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      <DropdownMenuPrimitive.Trigger asChild>{trigger}</DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={12}
          className={cx('yd yd-menu', className)}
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
  hint?: ReactNode
}) {
  return (
    <DropdownMenuPrimitive.Item
      className="yd-menu-item"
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

export function MenuLink({
  icon,
  children,
  href,
}: {
  icon?: ReactNode
  children: ReactNode
  href: string
}) {
  return (
    <DropdownMenuPrimitive.Item asChild className="yd-menu-item">
      <Link href={href}>
        {icon}
        <span>{children}</span>
      </Link>
    </DropdownMenuPrimitive.Item>
  )
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <DropdownMenuPrimitive.Label className="yd-menu-label">{children}</DropdownMenuPrimitive.Label>
}

export function MenuGap() {
  return <DropdownMenuPrimitive.Separator className="yd-menu-gap" />
}
