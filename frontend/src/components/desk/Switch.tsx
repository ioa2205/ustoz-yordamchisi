'use client'

import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import { SwitchPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'

/** Two-state toggle built on `SwitchPrimitive`. Pair with a visible label (`id`). */
export const Switch = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(function Switch({ className, ...props }, ref) {
  return (
    <SwitchPrimitive.Root ref={ref} className={cx('yd-switch', className)} {...props}>
      <SwitchPrimitive.Thumb className="yd-switch-thumb" />
    </SwitchPrimitive.Root>
  )
})
