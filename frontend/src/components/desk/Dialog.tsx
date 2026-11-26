'use client'

import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { DialogPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'
import { useDialogFocus } from './use-dialog-focus'

export { ConfirmProvider, useConfirm, type ConfirmOptions } from './ConfirmProvider'

/**
 * Centered modal from 760px up and a bottom sheet on phones.
 * Portal scrim and content carry `.yd`.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  footer,
  size,
  children,
  className,
  onOpenAutoFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  closeLabel: string
  footer?: ReactNode
  size?: 'sm' | 'lg' | undefined
  children?: ReactNode
  className?: string | undefined
  onOpenAutoFocus?: ((event: Event) => void) | undefined
}) {
  const focus = useDialogFocus(onOpenAutoFocus)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="yd yd-scrim" />
        <DialogPrimitive.Content
          className={cx('yd yd-dialog', className)}
          data-size={size}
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
