import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { getLocale, getMessages } from 'next-intl/server'
import { NextIntlClientProvider } from 'next-intl'
import {
  Inter,
  Fraunces,
  Onest,
  Source_Serif_4,
  JetBrains_Mono,
} from 'next/font/google'
import { Providers } from './providers'
import { ImpersonationBanner } from '@/features/admin/impersonation/ImpersonationBanner'
import { env } from '@/lib/env'
import '../styles/globals.css'

// "Daylight" type system (plan.md §2.3). The app is trilingual — Uzbek Latin +
// Russian / Uzbek Cyrillic — so every script must be covered, by the font or a
// per-script fallback. Coverage verified against Google Fonts subset listings:
//
//   • Fraunces       (display serif) — Latin + Latin-ext only, NO Cyrillic.
//   • Source Serif 4 (serif)         — Cyrillic ✓  → Cyrillic-serif fallback for
//     Fraunces, so Russian / Cyrillic-Uzbek headings keep a serif voice rather
//     than falling through to a sans. It sits right after Fraunces in
//     --font-display, so Latin renders in Fraunces and Cyrillic in Source Serif 4.
//   • Onest          (UI sans)       — Cyrillic ✓  → covers all three locales.
//   • JetBrains Mono (mono)          — Cyrillic ✓  → IDs / request-ids in any script.
//   • Inter          (sans)          — Cyrillic ✓  → last-resort sans fallback.
const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
})

const sourceSerif = Source_Serif_4({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-source-serif',
  display: 'swap',
})

const onest = Onest({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-onest',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '700'],
  variable: '--font-jetbrains',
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
        className={`${onest.variable} ${fraunces.variable} ${sourceSerif.variable} ${jetbrainsMono.variable} ${inter.variable} min-h-screen antialiased`}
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
