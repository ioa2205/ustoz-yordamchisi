import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { getLocale, getMessages } from 'next-intl/server'
import { NextIntlClientProvider } from 'next-intl'
import { Inter, JetBrains_Mono } from 'next/font/google'
import { Toaster } from '@app/ui'
import { Providers } from './providers'
import { ImpersonationBanner } from '@/features/admin/impersonation/ImpersonationBanner'
import { env } from '@/lib/env'
import '../styles/globals.css'

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
  display: 'swap',
})

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl()),
  title: 'Ustoz Yordamchisi',
  description: 'AI-powered teaching assistant for Uzbek educators',
  icons: { icon: '/icon.svg' },
  manifest: '/manifest.webmanifest',
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  const locale = await getLocale()
  const messages = await getMessages()
  const cookieStore = await cookies()
  const theme = cookieStore.get('app-theme')?.value
  return (
    <html
      lang={locale}
      className={theme === 'dark' ? 'dark' : undefined}
      suppressHydrationWarning
    >
      <body className={`${inter.variable} ${jetBrainsMono.variable} min-h-screen antialiased`}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>
            <ImpersonationBanner />
            {children}
          </Providers>
          <Toaster richColors position="top-right" />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
