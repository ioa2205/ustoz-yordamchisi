'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { useUiStore } from '@/stores/ui-store'
import { starPath } from './girih'
import { cx } from '@/lib/cx'

/**
 * The marketing header, in the Lapis & Gold language.
 *
 * It sits directly on the lapis portal rather than floating above it, so the
 * chrome and the hero read as one plane — you enter through the arch. Type on
 * it uses `--on-lapis`, never the theme's ink.
 *
 * The theme and locale controls reuse the mechanisms that already worked:
 * `useUiStore` for the three-way theme preference (ThemeProvider applies the
 * `.dark` class), and the `NEXT_LOCALE` cookie plus `router.refresh()` for
 * language, so the server re-renders in the chosen locale.
 */

const LOCALE_LABELS: Record<AppLocale, string> = {
  en: 'English',
  ru: 'Русский',
  uz: "O'zbek",
}

export function LapisHeader() {
  const t = useTranslations('lapis')
  const locale = useLocale() as AppLocale
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const [mounted, setMounted] = useState(false)
  const [systemDark, setSystemDark] = useState(false)

  useEffect(() => {
    setMounted(true)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const sync = () => setSystemDark(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  // Close the mobile sheet whenever the route changes.
  useEffect(() => setOpen(false), [pathname])

  const isDark = theme === 'dark' || (theme === 'system' && systemDark)

  const nav = [
    { href: '/features', label: t('nav.features') },
    { href: '/pricing', label: t('nav.pricing') },
    { href: '/about', label: t('nav.about') },
    { href: '/contact', label: t('nav.contact') },
  ]

  function changeLocale(next: string) {
    setBrowserCookie(localeCookieName, next)
    router.refresh()
  }

  return (
    <header className="relative z-20 bg-[hsl(var(--lapis))]">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-5 sm:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-3 text-[hsl(var(--on-lapis))]"
        >
          <svg viewBox="-14 -14 28 28" className="size-6" aria-hidden focusable="false">
            <path d={starPath(0, 0, 13)} fill="hsl(var(--gold))" />
          </svg>
          <span className="text-[0.95rem] font-semibold tracking-tight">
            {t('brand')}
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-8 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cx(
                'text-sm font-medium transition-colors duration-150 hover:text-[hsl(var(--gold-lit))]',
                pathname === item.href
                  ? 'text-[hsl(var(--gold))]'
                  : 'text-[hsl(var(--on-lapis))]',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-3">
          {/* Language. A native select — no dropdown library on a landing page. */}
          <label className="relative hidden items-center sm:inline-flex">
            <span className="sr-only">{t('nav.language')}</span>
            <select
              value={locale}
              onChange={(e) => changeLocale(e.target.value)}
              aria-label={t('nav.language')}
              className="cursor-pointer appearance-none bg-transparent py-2 pl-2 pr-6 text-sm font-medium text-[hsl(var(--on-lapis))] transition-colors hover:text-[hsl(var(--gold-lit))]"
            >
              {locales.map((item) => (
                <option key={item} value={item} className="text-black">
                  {LOCALE_LABELS[item]}
                </option>
              ))}
            </select>
            <svg
              className="pointer-events-none absolute right-1 size-3.5 text-[hsl(var(--on-lapis-dim))]"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden
            >
              <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </label>

          {/* Theme. Renders a stable placeholder until mounted so the icon never
              flips mid-paint. */}
          {mounted ? (
            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label={isDark ? t('nav.toLight') : t('nav.toDark')}
              title={isDark ? t('nav.toLight') : t('nav.toDark')}
              className="inline-flex size-9 items-center justify-center text-[hsl(var(--on-lapis))] transition-colors hover:text-[hsl(var(--gold-lit))]"
            >
              <ThemeIcon dark={isDark} />
            </button>
          ) : (
            <span aria-hidden className="inline-flex size-9 items-center justify-center text-[hsl(var(--on-lapis-dim))]">
              <ThemeIcon dark={false} />
            </span>
          )}

          <Link
            href="/login"
            className="hidden text-sm font-medium text-[hsl(var(--on-lapis))] transition-colors hover:text-[hsl(var(--gold-lit))] sm:block"
          >
            {t('nav.login')}
          </Link>

          <Link
            href="/register"
            className="gold-leaf-surface hidden px-5 py-2.5 text-sm font-semibold sm:block"
          >
            {t('nav.start')}
          </Link>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="lapis-mobile-nav"
            className="inline-flex size-9 items-center justify-center text-[hsl(var(--on-lapis))] lg:hidden"
          >
            <span className="sr-only">{open ? t('nav.close') : t('nav.menu')}</span>
            <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden>
              {open ? (
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              ) : (
                <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile sheet. A deeper lapis plane — tone separates it, not a border. */}
      {open ? (
        <div id="lapis-mobile-nav" className="bg-[hsl(var(--plane-3))] lg:hidden">
          <nav className="mx-auto flex max-w-6xl flex-col px-5 py-3 sm:px-8">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="py-3.5 text-base font-medium text-[hsl(var(--on-lapis))]"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/login" className="py-3.5 text-base font-medium text-[hsl(var(--on-lapis))]">
              {t('nav.login')}
            </Link>
            <div className="flex items-center gap-3 py-4">
              <label className="relative inline-flex items-center">
                <span className="sr-only">{t('nav.language')}</span>
                <select
                  value={locale}
                  onChange={(e) => changeLocale(e.target.value)}
                  aria-label={t('nav.language')}
                  className="cursor-pointer appearance-none bg-transparent py-2 pl-0 pr-6 text-base font-medium text-[hsl(var(--on-lapis))]"
                >
                  {locales.map((item) => (
                    <option key={item} value={item} className="text-black">
                      {LOCALE_LABELS[item]}
                    </option>
                  ))}
                </select>
                <svg className="pointer-events-none absolute right-1 size-3.5 text-[hsl(var(--on-lapis-dim))]" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </label>
            </div>
            <Link
              href="/register"
              className="gold-leaf-surface mb-4 mt-1 px-5 py-3.5 text-center text-sm font-semibold"
            >
              {t('nav.start')}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  )
}

function ThemeIcon({ dark }: { dark: boolean }) {
  return dark ? (
    <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" aria-hidden>
      <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10 2v2M10 16v2M2 10h2M16 10h2M4.6 4.6l1.4 1.4M14 14l1.4 1.4M15.4 4.6L14 6M6 14l-1.4 1.4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" aria-hidden>
      <path
        d="M16.5 12.4A7 7 0 017.6 3.5a7 7 0 108.9 8.9z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
