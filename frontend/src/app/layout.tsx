import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { getLocale, getMessages } from 'next-intl/server'
import { NextIntlClientProvider } from 'next-intl'
import {
  Inter,
  Lora,
  Plus_Jakarta_Sans,
  Newsreader,
  Space_Mono,
} from 'next/font/google'
import { Providers } from './providers'
import { ImpersonationBanner } from '@/features/admin/impersonation/ImpersonationBanner'
import { env } from '@/lib/env'
import '../styles/globals.css'

// "Warm Studio" type system. Plus Jakarta (UI), Newsreader (display serif) and
// Space Mono cover Latin only, so Inter stays loaded as the Cyrillic fallback
// for Uzbek/Russian — referenced last in every font stack in tokens.css.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
})

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
})

// Newsreader ships no Cyrillic glyphs on Google Fonts, so Russian /
// Cyrillic-Uzbek headings used to fall through to Inter (sans) and lose the
// editorial feel. Lora is a warm literary serif *with* Cyrillic — it sits in
// the --font-display stack right after Newsreader, so Latin still renders in
// Newsreader while Cyrillic glyphs render in a matching serif instead of sans.
const lora = Lora({
  subsets: ['latin', 'cyrillic'],
  weight: ['500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-lora',
  display: 'swap',
})

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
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
      <body
        className={`${jakarta.variable} ${newsreader.variable} ${lora.variable} ${spaceMono.variable} ${inter.variable} min-h-screen antialiased`}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>
            <ImpersonationBanner />
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
