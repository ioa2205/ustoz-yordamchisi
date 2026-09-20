'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Check, ChevronDown, Moon, Sun } from 'lucide-react'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { useUiStore } from '@/stores/ui-store'
import { LOCALE_LABELS } from './nav'

/**
 * The two chrome controls every public surface carries — the marketing header
 * and, since the account flow shares the same design system, the sign-in,
 * password and onboarding screens too. They live here rather than in
 * `SiteHeader` so all of those render one implementation of "switch language"
 * and "switch theme" instead of three that drift apart.
 */

/**
 * Language switcher. A real menu rather than a bare `<select>`: the concept
 * shows a chevron-led control, and a menu lets us mark the active locale with a
 * check and keep the trigger typographic. Locale is stored in the same cookie
 * the middleware and `next-intl` already read, so nothing else has to change.
 */
export function LanguageMenu() {
  const t = useTranslations('site.nav')
  const locale = useLocale() as AppLocale
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        root.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(next: AppLocale) {
    setBrowserCookie(localeCookieName, next)
    setOpen(false)
    router.refresh()
  }

  return (
    <div className="uy-lang" ref={root}>
      <button
        type="button"
        className="uy-lang-btn"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="sr-only">{t('language')}</span>
        <span aria-hidden="true">{LOCALE_LABELS[locale].short}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open ? (
        <div className="uy-lang-menu" id={id} role="menu" aria-label={t('language')}>
          {locales.map((item) => (
            <button
              key={item}
              type="button"
              role="menuitemradio"
              aria-checked={item === locale}
              lang={item}
              onClick={() => choose(item)}
            >
              {LOCALE_LABELS[item].long}
              {item === locale ? <Check size={15} aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/**
 * The theme actually on screen. The app keeps a three-way preference
 * (light|dark|system); this resolves "system" against the OS. `mounted` is
 * false until the stored preference and `matchMedia` can be trusted, so a
 * control can hold its place instead of rendering the wrong state first.
 */
export function useResolvedTheme(): { mounted: boolean; dark: boolean } {
  const theme = useUiStore((state) => state.theme)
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

  return { mounted, dark: theme === 'dark' || (theme === 'system' && systemDark) }
}

/**
 * Light/dark switch — flips to the explicit opposite of what is on screen,
 * which is the behaviour a visitor expects from a single button.
 */
export function ThemeToggle() {
  const t = useTranslations('site.nav')
  const setTheme = useUiStore((state) => state.setTheme)
  const { mounted, dark } = useResolvedTheme()

  // Reserve the space before hydration so the row never reflows mid-paint.
  if (!mounted) {
    return <span className="uy-icon-btn" aria-hidden="true" />
  }

  return (
    <button
      type="button"
      className="uy-icon-btn"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? t('toLight') : t('toDark')}
      title={dark ? t('toLight') : t('toDark')}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  )
}
