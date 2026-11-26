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
import dynamic from 'next/dynamic'

const LazyConfirmDialog = dynamic(() => import('./ConfirmDialog').then((m) => m.ConfirmDialog), {
  ssr: false,
})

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
      {request ? <LazyConfirmDialog request={request} onSettle={settle} /> : null}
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
