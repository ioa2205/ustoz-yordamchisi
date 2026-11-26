'use client'

import { SessionProvider } from 'next-auth/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useEffect, useState, type ComponentProps, type ComponentType, type ReactNode } from 'react'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { createAppQueryClient } from '@/lib/query/client'
import { ErrorCopyBridge } from '@/lib/query/ErrorCopyBridge'
import { JobsSocketProvider } from '@/lib/jobs/JobsSocketProvider'
import { NotificationsSocketProvider } from '@/lib/notifications/NotificationsSocketProvider'
import { useUiStore, type ThemeMode } from '@/stores/ui-store'
import { BrowserActivityProvider } from '@/lib/runtime/BrowserActivityProvider'

type ToasterComponent = ComponentType<ComponentProps<typeof import('@app/ui/toast').Toaster>>

let cachedToaster: ToasterComponent | null = null
let pendingToaster: Promise<ToasterComponent> | null = null

function loadToaster(): Promise<ToasterComponent> {
  if (cachedToaster) return Promise.resolve(cachedToaster)
  pendingToaster ??= import('@app/ui/toast').then((mod) => {
    cachedToaster = mod.Toaster
    return mod.Toaster
  })
  return pendingToaster
}

/** Defer sonner until load + idle so it stays out of initial startup scripts (P15). */
function LazyToaster({ theme }: { theme: ThemeMode }) {
  const [Impl, setImpl] = useState<ToasterComponent | null>(() => cachedToaster)

  useEffect(() => {
    if (Impl) return
    let cancelled = false
    let triggered = false
    let loadHandler: (() => void) | null = null
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null
    let idleKind: 'idle' | 'timeout' | null = null
    let idleHandle: number | ReturnType<typeof setTimeout> | null = null
    const interactionEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const

    const removeInteraction = () => {
      for (const ev of interactionEvents) {
        window.removeEventListener(ev, start)
      }
    }

    const start = () => {
      if (cancelled || triggered) return
      triggered = true
      removeInteraction()
      if (loadHandler) {
        window.removeEventListener('load', loadHandler)
        loadHandler = null
      }
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      if (idleHandle !== null) {
        if (idleKind === 'idle' && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleHandle as number)
        } else {
          clearTimeout(idleHandle as ReturnType<typeof setTimeout>)
        }
        idleHandle = null
        idleKind = null
      }
      void loadToaster().then((Comp) => {
        if (!cancelled) setImpl(() => Comp)
      })
    }

    if (typeof window.requestIdleCallback !== 'function') {
      idleKind = 'timeout'
      idleHandle = setTimeout(start, 0)
    } else {
      for (const ev of interactionEvents) {
        window.addEventListener(ev, start, { once: true, passive: true })
      }
      const armQuietFallback = () => {
        if (cancelled || triggered) return
        fallbackTimer = setTimeout(() => {
          fallbackTimer = null
          if (cancelled || triggered) return
          idleKind = 'idle'
          idleHandle = window.requestIdleCallback(start, { timeout: 2500 })
        }, 5000)
      }
      if (document.readyState === 'complete') {
        armQuietFallback()
      } else {
        loadHandler = () => {
          loadHandler = null
          armQuietFallback()
        }
        window.addEventListener('load', loadHandler, { once: true })
      }
    }

    return () => {
      cancelled = true
      removeInteraction()
      if (loadHandler) window.removeEventListener('load', loadHandler)
      if (fallbackTimer !== null) clearTimeout(fallbackTimer)
      if (idleHandle !== null) {
        if (idleKind === 'idle' && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleHandle as number)
        } else {
          clearTimeout(idleHandle as ReturnType<typeof setTimeout>)
        }
      }
    }
  }, [Impl])

  if (!Impl) return null
  return <Impl position="top-right" theme={theme} closeButton toastOptions={{ duration: 6000 }} />
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => createAppQueryClient())
  const theme = useUiStore((state) => state.theme)

  return (
    <SessionProvider>
      <BrowserActivityProvider>
        <QueryClientProvider client={queryClient}>
          <ErrorCopyBridge />
          <ThemeProvider>
            <JobsSocketProvider>
              <NotificationsSocketProvider>{children}</NotificationsSocketProvider>
            </JobsSocketProvider>
          </ThemeProvider>
          <LazyToaster theme={theme} />
          {process.env.NODE_ENV === 'development' ? (
            <ReactQueryDevtools initialIsOpen={false} />
          ) : null}
        </QueryClientProvider>
      </BrowserActivityProvider>
    </SessionProvider>
  )
}
