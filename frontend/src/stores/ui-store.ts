'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, call } from '@/lib/api/client'
import { setBrowserCookie } from '@/lib/browser-cookie'

export type ThemeMode = 'light' | 'dark' | 'system'

interface UiState {
  theme: ThemeMode
  showSunday: boolean
  defaultLessonMinutes: number
  commandPaletteOpen: boolean
  commandPaletteSeed: string
  commandPaletteMode: 'find' | 'create'
  setTheme: (theme: ThemeMode) => void
  setShowSunday: (showSunday: boolean) => void
  setDefaultLessonMinutes: (minutes: number) => void
  setCommandPaletteOpen: (open: boolean, seed?: string, mode?: 'find' | 'create') => void
}

let mirrorTimer: ReturnType<typeof setTimeout> | null = null

function mirrorTheme(theme: ThemeMode) {
  if (mirrorTimer) clearTimeout(mirrorTimer)
  mirrorTimer = setTimeout(async () => {
    const patch = { theme: theme.toUpperCase() as 'LIGHT' | 'DARK' | 'SYSTEM' }
    // Auth middleware attaches the bearer; if no session, the request 401s
    // and we swallow it — the cookie-mirrored preference is still applied.
    await call(api.PATCH('/users/me/profile', { body: patch })).catch(() => undefined)
  }, 500)
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'system',
      showSunday: false,
      defaultLessonMinutes: 45,
      commandPaletteOpen: false,
      commandPaletteSeed: '',
      commandPaletteMode: 'find',
      setTheme: (theme) => {
        set({ theme })
        setBrowserCookie('app-theme', theme)
        mirrorTheme(theme)
      },
      setShowSunday: (showSunday) => set({ showSunday }),
      setDefaultLessonMinutes: (defaultLessonMinutes) => set({ defaultLessonMinutes }),
      setCommandPaletteOpen: (commandPaletteOpen, seed, mode) =>
        set({
          commandPaletteOpen,
          commandPaletteSeed: seed ?? '',
          commandPaletteMode: mode ?? (commandPaletteOpen && seed ? 'create' : 'find'),
        }),
    }),
    {
      name: 'ustoz-ui',
      // v1 dropped the accent colour; P16 dropped retired sidebarCollapsed and
      // notificationsDrawerOpen fields while keeping version 1.
      version: 1,
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<
          Pick<UiState, 'theme' | 'showSunday' | 'defaultLessonMinutes'>
        >
        return {
          theme: state.theme ?? 'system',
          showSunday: state.showSunday ?? false,
          defaultLessonMinutes: state.defaultLessonMinutes ?? 45,
        } as UiState
      },
      partialize: (state) => ({
        theme: state.theme,
        showSunday: state.showSunday,
        defaultLessonMinutes: state.defaultLessonMinutes,
      }),
    },
  ),
)
