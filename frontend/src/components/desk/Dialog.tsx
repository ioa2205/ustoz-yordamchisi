'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { DialogPrimitive } from '@app/ui'
import { cx } from '@/lib/cx'
import { Button } from './Button'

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
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="yd yd-scrim" />
        <DialogPrimitive.Content
          className={cx('yd yd-dialog', className)}
          data-size={size}
          {...(description ? {} : { 'aria-describedby': undefined })}
          {...(onOpenAutoFocus ? { onOpenAutoFocus } : {})}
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

export interface ConfirmOptions {
  title: string
  body?: string | undefined
  confirmLabel: string
  cancelLabel: string
  closeLabel?: string | undefined
  tone?: 'danger' | 'primary' | undefined
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((options) => {
    resolver.current?.(false)
    setRequest(options)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value)
    resolver.current = null
    setRequest(null)
  }, [])

  const value = useMemo(() => confirm, [confirm])

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Dialog
        open={request !== null}
        onOpenChange={(open) => {
          if (!open) settle(false)
        }}
        size="sm"
        title={request?.title ?? ''}
        description={request?.body}
        closeLabel={request?.closeLabel ?? request?.cancelLabel ?? ''}
        footer={
          request ? (
            <>
              <Button tone="quiet" onClick={() => settle(false)}>
                {request.cancelLabel}
              </Button>
              <Button
                tone={request.tone === 'primary' ? 'primary' : 'danger-solid'}
                onClick={() => settle(true)}
              >
                {request.confirmLabel}
              </Button>
            </>
          ) : null
        }
      />
    </ConfirmContext.Provider>
  )
}

/** Promise-based confirmation dialog matching the legacy `components/ua/Dialog` API. */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext)
  return useCallback<ConfirmFn>(
    (options) => {
      if (confirm) return confirm(options)
      return Promise.resolve(
        typeof window !== 'undefined' &&
          window.confirm([options.title, options.body].filter(Boolean).join('\n\n')),
      )
    },
    [confirm],
  )
}
