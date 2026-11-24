import '@/styles/desk-tokens.css'
import '@/styles/desk-kit.css'
import '@/styles/desk-shell.css'
import '@/styles/desk-assistant.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { DeskPreviewProviders } from './DeskPreviewProviders'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function PreviewDeskLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound()

  return (
    <div className="yd yd-preview">
      <DeskPreviewProviders>{children}</DeskPreviewProviders>
    </div>
  )
}
