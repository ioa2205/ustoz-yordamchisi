'use client'

import { SessionProvider } from 'next-auth/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
// From @app/ui, not 'sonner': features call `toast` from @app/ui, and the
// Toaster only renders toasts sent through the same copy of sonner.
import { Toaster } from '@app/ui'
import { useState, type ReactNode } from 'react'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { createAppQueryClient } from '@/lib/query/client'
import { ErrorCopyBridge } from '@/lib/query/ErrorCopyBridge'
import { JobsSocketProvider } from '@/lib/jobs/JobsSocketProvider'
import { NotificationsSocketProvider } from '@/lib/notifications/NotificationsSocketProvider'
import { useUiStore } from '@/stores/ui-store'
import { BrowserActivityProvider } from '@/lib/runtime/BrowserActivityProvider'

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
          <Toaster
            position="top-right"
            theme={theme}
            closeButton
            toastOptions={{ duration: 6000 }}
          />
          {process.env.NODE_ENV === 'development' ? (
            <ReactQueryDevtools initialIsOpen={false} />
          ) : null}
        </QueryClientProvider>
      </BrowserActivityProvider>
    </SessionProvider>
  )
}
