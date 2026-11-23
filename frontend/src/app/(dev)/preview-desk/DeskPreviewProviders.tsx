'use client'

import type { ReactNode } from 'react'
import { ConfirmProvider, TooltipProvider } from '@/components/desk'

export function DeskPreviewProviders({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <ConfirmProvider>{children}</ConfirmProvider>
    </TooltipProvider>
  )
}
