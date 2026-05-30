'use client'

import { SessionProvider } from 'next-auth/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { Toaster } from 'sonner'
import { useState, type ReactNode } from 'react'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { createAppQueryClient } from '@/lib/query/client'
import { JobsSocketProvider } from '@/lib/jobs/JobsSocketProvider'
import { NotificationsSocketProvider } from '@/lib/notifications/NotificationsSocketProvider'

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => createAppQueryClient())

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <JobsSocketProvider>
            <NotificationsSocketProvider>{children}</NotificationsSocketProvider>
          </JobsSocketProvider>
        </ThemeProvider>
        <Toaster
          position="top-right"
          closeButton
          richColors
          toastOptions={{ duration: 6000 }}
        />
        {process.env.NODE_ENV === 'development' ? (
          <ReactQueryDevtools initialIsOpen={false} />
        ) : null}
      </QueryClientProvider>
    </SessionProvider>
  )
}
