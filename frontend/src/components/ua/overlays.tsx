'use client'

import { forwardRef, useEffect, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PopoverPrimitive, SwitchPrimitive } from '@app/ui'
import { useHydrated } from '@/lib/use-hydrated'
import { cx } from './cx'

/** A small panel anchored to a control (a date picker, a filter). */
export function UaPopover({
  trigger,
  children,
  open,
  onOpenChange,
  align = 'start',
  label,
  className,
}: {
  trigger: ReactNode
  children: ReactNode
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  align?: 'start' | 'center' | 'end'
  /** Accessible name of the panel. */
  label?: string | undefined
  className?: string | undefined
}) {
  return (
    <PopoverPrimitive.Root
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={align}
          sideOffset={8}
          collisionPadding={12}
          aria-label={label}
          className={cx('ua-layer ua-pop', className)}
          data-panel=""
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/** On/off, two fills and a thumb. Pair it with a visible label (`id`). */
export const UaSwitch = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(function UaSwitch({ className, ...props }, ref) {
  return (
    <SwitchPrimitive.Root ref={ref} className={cx('ua-switch-root', className)} {...props}>
      <SwitchPrimitive.Thumb className="ua-switch-thumb" />
    </SwitchPrimitive.Root>
  )
})

let docks = 0

/**
 * A phone-only bar of a page's main actions, fixed above the home indicator.
 * While one is mounted the bottom tab bar steps aside (`data-ua-dock` on
 * <html>), so the screen never carries two bars. Portalled, because a page is
 * a CSS container and would otherwise trap `position: fixed`.
 */
export function ActionDock({ children, label }: { children: ReactNode; label: string }) {
  const hydrated = useHydrated()

  useEffect(() => {
    docks += 1
    document.documentElement.setAttribute('data-ua-dock', '')
    return () => {
      docks -= 1
      if (docks <= 0) document.documentElement.removeAttribute('data-ua-dock')
    }
  }, [])

  if (!hydrated) return null
  return createPortal(
    <div className="ua-layer ua-dock" role="toolbar" aria-label={label || undefined}>
      {children}
    </div>,
    document.body,
  )
}
