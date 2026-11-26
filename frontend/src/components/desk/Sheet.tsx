'use client'

import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { DialogPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'
import { useDialogFocus } from './use-dialog-focus'

/** Slide-over drawer (`side="right"`) or bottom sheet (`side="bottom"`). */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  footer,
  side = 'right',
  children,
  className,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  closeLabel: string
  footer?: ReactNode
  side?: 'right' | 'bottom' | undefined
  children?: ReactNode
  className?: string | undefined
  onOpenAutoFocus?: ((event: Event) => void) | undefined
  onCloseAutoFocus?: ((event: Event) => void) | undefined
}) {
  const focus = useDialogFocus(onOpenAutoFocus, onCloseAutoFocus)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="yd yd-scrim" />
        <DialogPrimitive.Content
          className={cx('yd yd-sheet', className)}
          data-side={side}
          {...(description ? {} : { 'aria-describedby': undefined })}
          {...focus}
        >
          <div className="yd-dialog-head">
            <div>
              <DialogPrimitive.Title className="yd-dialog-title">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="yd-dialog-sub">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <button type="button" className="yd-icon-btn" aria-label={closeLabel}>
                <X size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>
          {children ? <div className="yd-dialog-body">{children}</div> : null}
          {footer ? <div className="yd-dialog-foot">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
