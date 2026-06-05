'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { MarketingThemeToggle } from '@/components/marketing/MarketingThemeToggle'
import { MarketingLocaleSwitcher } from '@/components/marketing/MarketingLocaleSwitcher'

/**
 * Shared shell for every auth surface (login, register, forgot-password,
 * reset-password). A single calm, centered column on the warm canvas — no
 * split panel, no ruled background. It keeps the chrome the marketing home
 * established (wordmark, theme toggle, locale switcher, back-to-home) and the
 * editorial voice (serif title, mono eyebrow) so it still reads as one product
 * with "The Teacher's Almanac". The page owns the single <h1> (the form title).
 */

/** Compact serif wordmark + accent monogram. */
function Wordmark({ label, className }: { label: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ''}`}>
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-xl bg-accent text-[0.95rem] font-semibold text-accent-foreground shadow-[var(--shadow-panel)]"
      >
        U
      </span>
      <span className="font-serif text-lg tracking-tight">{label}</span>
    </span>
  )
}

// Subtle paper grain — genuine fractal noise, not a grid. Sits at very low
// opacity over the whole canvas so it reads as texture, never pattern.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  const t = useTranslations('auth')

  return (
    <main className="relative flex min-h-screen flex-col bg-background">
      {/* Quiet atmosphere: one soft accent bloom + faint grain. No lines. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[36rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/10 blur-[130px]" />
        <div
          className="absolute inset-0 opacity-[0.04] mix-blend-overlay"
          style={{ backgroundImage: GRAIN }}
        />
      </div>

      {/* Top chrome */}
      <header className="relative flex items-center justify-between gap-4 px-6 py-6 sm:px-10">
        <Link
          href="/"
          className="group inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
          {t('backToHome')}
        </Link>
        <div className="flex items-center gap-2">
          <MarketingThemeToggle />
          <MarketingLocaleSwitcher />
        </div>
      </header>

      {/* Centered column */}
      <div className="relative flex flex-1 items-center justify-center px-6 pb-16 pt-4 sm:px-10">
        <div className="w-full max-w-md">
          <div className="flex justify-center">
            <Link
              href="/"
              className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Wordmark label={t('brand')} />
            </Link>
          </div>

          <div className="mt-9 rounded-2xl border border-border bg-card/85 p-8 shadow-[var(--shadow-panel)] backdrop-blur-sm sm:p-10">
            <div className="space-y-2.5">
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">
                {t('panelEyebrow')}
              </p>
              <h1 className="font-serif text-[1.95rem] leading-tight tracking-tight">{title}</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
            </div>
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </div>
    </main>
  )
}
