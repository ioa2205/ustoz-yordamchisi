'use client'

import type { ReactNode } from 'react'
import { TooltipPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'

export interface TooltipPortalProps {
  content: ReactNode
  children: ReactNode
  side: 'top' | 'right' | 'bottom' | 'left'
  align: 'start' | 'center' | 'end'
  className?: string | undefined
  delayDuration: number
  hasProvider: boolean
}

export function TooltipPortal({
  content,
  children,
  side,
  align,
  className,
  delayDuration,
  hasProvider,
}: TooltipPortalProps) {
  const root = (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className={cx('yd yd-tooltip', className)}
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )

  return hasProvider ? (
    root
  ) : (
    <TooltipPrimitive.Provider delayDuration={delayDuration}>{root}</TooltipPrimitive.Provider>
  )
}

export function TooltipPrimitiveProvider({
  children,
  delayDuration,
}: {
  children: ReactNode
  delayDuration: number
}) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration}>{children}</TooltipPrimitive.Provider>
}
