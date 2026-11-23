'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { TooltipPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'

const TooltipProviderContext = createContext(false)

/** Provides shared delay/skip behavior for nested `<Tooltip>` instances. */
export function TooltipProvider({
  children,
  delayDuration = 300,
}: {
  children: ReactNode
  delayDuration?: number | undefined
}) {
  return (
    <TooltipProviderContext.Provider value={true}>
      <TooltipPrimitive.Provider delayDuration={delayDuration}>{children}</TooltipPrimitive.Provider>
    </TooltipProviderContext.Provider>
  )
}

/** Accessible hover/focus hint whose portal carries `.yd`. */
export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  className,
}: {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left' | undefined
  align?: 'start' | 'center' | 'end' | undefined
  className?: string | undefined
}) {
  const hasProvider = useContext(TooltipProviderContext)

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

  return hasProvider ? root : <TooltipPrimitive.Provider delayDuration={300}>{root}</TooltipPrimitive.Provider>
}
