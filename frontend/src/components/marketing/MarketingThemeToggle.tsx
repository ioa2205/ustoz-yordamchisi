'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useUiStore } from '@/stores/ui-store'

/**
 * Compact light/dark switch for the marketing header. The app stores a
 * three-way preference (light | dark | system) in `useUiStore`; here we resolve
 * the *effective* theme and flip to the explicit opposite on click, so the
 * landing page always has a working, predictable toggle without dragging in the
 * full app-shell ThemeControls dropdown. ThemeProvider (mounted in providers)
 * applies the resulting `.dark` class.
 */
export function MarketingThemeToggle() {
  const t = useTranslations('marketing')
  const theme = useUiStore((state) => state.theme)
  const setTheme = useUiStore((state) => state.setTheme)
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

  const isDark = theme === 'dark' || (theme === 'system' && systemDark)

  // Stable placeholder before hydration so the button never flips icons mid-paint.
  if (!mounted) {
    return (
      <span
        aria-hidden
        className="inline-flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground"
      >
        <Sun className="size-4" />
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? t('theme.toLight') : t('theme.toDark')}
      title={isDark ? t('theme.toLight') : t('theme.toDark')}
      className="inline-flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}
