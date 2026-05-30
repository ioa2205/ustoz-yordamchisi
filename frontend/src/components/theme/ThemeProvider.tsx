'use client'

import { useEffect } from 'react'
import { accentHsl, useUiStore, type ThemeMode } from '@/stores/ui-store'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useUiStore((state) => state.theme)
  const accent = useUiStore((state) => state.accent)

  useEffect(() => {
    const root = document.documentElement
    const applyTheme = (mode: ThemeMode) => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && prefersDark))
    }

    applyTheme(theme)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme(theme)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    const palette = accentHsl[accent]
    Object.entries(palette).forEach(([step, value]) => {
      root.style.setProperty(`--accent-${step}`, value)
    })
    root.style.setProperty('--accent', palette['600'])
  }, [accent])

  return children
}
