import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { cookies, headers } from 'next/headers'
import { getLocale, getMessages } from 'next-intl/server'
import { NextIntlClientProvider } from 'next-intl'
import {
  Inter,
  Fraunces,
  Source_Serif_4,
  JetBrains_Mono,
  Unbounded,
  Manrope,
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
} from 'next/font/google'
import { pickMessages } from '@/components/i18n/ClientMessages'
import { Providers } from './providers'
import { onest } from './onest'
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
  preload: false,
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
})

const sourceSerif = Source_Serif_4({
  preload: false,
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-source-serif',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  preload: false,
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
})

const inter = Inter({
  preload: false,
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
  display: 'swap',
})

// "Lapis & Gold" marketing faces (project-documentation/design-lapis-and-gold.md
// §5). Scoped to `.lapis`; the authenticated app keeps Fraunces / Onest. All
// three ship complete Cyrillic, verified against the Google Fonts metadata API
// -- the site is trilingual and a display face without Cyrillic would collapse
// Russian and Uzbek-Cyrillic.
//
//   • Unbounded          display -- geometric, built from circles and straight
//     lines, the same instruments that construct girih.
//   • Manrope            body / UI -- geometric humanist, quiet.
//   • Cormorant Garamond inscription -- the ancestral voice, used sparingly.
const unbounded = Unbounded({
  preload: false,
  subsets: ['latin', 'cyrillic'],
  weight: 'variable',
  variable: '--font-unbounded',
  display: 'swap',
})

const manrope = Manrope({
  preload: false,
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
})

// Public marketing display face (scoped to `.uy`). Plus Jakarta Sans is the
// geometric grotesk the marketing concept is drawn in, but it ships NO Cyrillic
// -- so `--uy-display` lists Manrope 800 straight after it. Latin (Uzbek /
// English) renders in Jakarta, Cyrillic (Russian) in Manrope, and the two are
// close enough in width and axis that a trilingual headline keeps one voice.
const jakarta = Plus_Jakarta_Sans({
  preload: false,
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jakarta',
  display: 'swap',
})

const cormorant = Cormorant_Garamond({
  preload: false,
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
})

/**
 * Runs before first paint. The server only knows an explicit `app-theme=dark`
 * cookie; a teacher on "system" with a dark OS would otherwise see the light
 * page flash before ThemeProvider hydrates and adds `dark`.
 */
/**
 * What the root's own client components read (the impersonation banner, query
 * error copy, and the root 404 and error pages). Every route group adds its
 * own provider with the namespaces it needs (`ClientMessages`).
 */
const ROOT_CLIENT_MESSAGES = ['common', 'admin.impersonation', 'app.states'] as const

const THEME_BOOT = `(function(){try{var m=document.cookie.match(/(?:^|; )app-theme=([^;]+)/);var t=m?decodeURIComponent(m[1]):'';if(!t){var s=JSON.parse(localStorage.getItem('ustoz-ui')||'null');t=s&&s.state&&s.state.theme||''}if(t!=='light'&&t!=='dark')t='system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()`

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl()),
  title: 'Ustoz-Yordamchisi',
  description: 'Lesson plans, teaching materials and class records in one place.',
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48' },
      { url: '/icon.svg?v=2', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: { url: '/apple-touch-icon.png?v=2', sizes: '180x180' },
  },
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
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <html
      lang={locale}
      // next/font variables MUST live on <html>, not <body>: `--font-sans` and
      // `--font-display` are declared at `:root`, and a var() resolves in the
      // scope it is *declared* in. On <body> they are invisible to `:root`,
      // which makes every font declaration invalid and silently falls the whole
      // product back to the preflight system sans.
      className={[
        onest.variable,
        fraunces.variable,
        sourceSerif.variable,
        jetbrainsMono.variable,
        inter.variable,
        unbounded.variable,
        manrope.variable,
        cormorant.variable,
        jakarta.variable,
        theme === 'dark' ? 'dark' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      // globals.css scrolls in-page anchors smoothly; this tells Next to keep
      // route changes instant (and silences its dev warning about it).
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Browsers hide a script's nonce from the DOM after parsing, so the
            attribute always "differs" on hydration; nothing here is dynamic. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-screen antialiased">
        <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ROOT_CLIENT_MESSAGES)}>
          <Providers>
            <ImpersonationBanner />
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
