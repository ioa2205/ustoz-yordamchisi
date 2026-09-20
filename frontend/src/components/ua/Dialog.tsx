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
import { Button } from './Button'
import { cx } from './cx'

/**
 * A dialog in the app's language: centred on a desk, a bottom sheet on a
 * phone (`side` opens a working panel from the right instead). Title and
 * description are always wired for assistive tech; the close label comes from
 * the caller so it is in the teacher's language.
 */
export function UaDialog({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  footer,
  size,
  variant,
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
  variant?: 'side' | undefined
  children?: ReactNode
  className?: string | undefined
  onOpenAutoFocus?: ((event: Event) => void) | undefined
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ua-scrim" />
        <DialogPrimitive.Content
          className={cx('ua-layer ua-dialog', className)}
          data-size={size}
          data-variant={variant}
          {...(description ? {} : { 'aria-describedby': undefined })}
          {...(onOpenAutoFocus ? { onOpenAutoFocus } : {})}
        >
          <div className="ua-dialog-head">
            <div>
              <DialogPrimitive.Title className="ua-dialog-title">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="ua-dialog-sub">{description}</DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <button type="button" className="ua-icon" aria-label={closeLabel}>
                <X size={20} aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>
          {children ? <div className="ua-dialog-body">{children}</div> : null}
          {footer ? <div className="ua-dialog-foot">{footer}</div> : null}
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
  /** Close button label (the ×). Defaults to the cancel label. */
  closeLabel?: string | undefined
  tone?: 'danger' | 'primary' | undefined
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

/**
 * Hosts the one confirm dialog for everything under it. `useConfirm()` then
 * replaces `window.confirm`: `if (!(await confirm({...}))) return`.
 */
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
      <UaDialog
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
              <Button onClick={() => settle(false)}>{request.cancelLabel}</Button>
              <Button tone={request.tone === 'primary' ? 'primary' : 'danger'} onClick={() => settle(true)}>
                {request.confirmLabel}
              </Button>
            </>
          ) : null
        }
      />
    </ConfirmContext.Provider>
  )
}

/** Ask before something that can't be undone. Falls back to the browser's
 *  confirm outside a `ConfirmProvider` (tests, previews). */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext)
  return useCallback<ConfirmFn>(
    (options) => {
      if (confirm) return confirm(options)
      return Promise.resolve(
        typeof window !== 'undefined' && window.confirm([options.title, options.body].filter(Boolean).join('\n\n')),
      )
    },
    [confirm],
  )
}
