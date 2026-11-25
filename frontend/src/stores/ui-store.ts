'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, call } from '@/lib/api/client'
import { setBrowserCookie } from '@/lib/browser-cookie'

export type ThemeMode = 'light' | 'dark' | 'system'

interface UiState {
  theme: ThemeMode
  sidebarCollapsed: boolean
  showSunday: boolean
  defaultLessonMinutes: number
  commandPaletteOpen: boolean
  commandPaletteSeed: string
  commandPaletteMode: 'find' | 'create'
  notificationsDrawerOpen: boolean
  setTheme: (theme: ThemeMode) => void
  setSidebarCollapsed: (collapsed: boolean) => void
  setShowSunday: (showSunday: boolean) => void
  setDefaultLessonMinutes: (minutes: number) => void
  setCommandPaletteOpen: (open: boolean, seed?: string, mode?: 'find' | 'create') => void
  setNotificationsDrawerOpen: (open: boolean) => void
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
      sidebarCollapsed: false,
      showSunday: false,
      defaultLessonMinutes: 45,
      commandPaletteOpen: false,
      commandPaletteSeed: '',
      commandPaletteMode: 'find',
      notificationsDrawerOpen: false,
      setTheme: (theme) => {
        set({ theme })
        setBrowserCookie('app-theme', theme)
        mirrorTheme(theme)
      },
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setShowSunday: (showSunday) => set({ showSunday }),
      setDefaultLessonMinutes: (defaultLessonMinutes) => set({ defaultLessonMinutes }),
      setCommandPaletteOpen: (commandPaletteOpen, seed, mode) =>
        set({
          commandPaletteOpen,
          commandPaletteSeed: seed ?? '',
          commandPaletteMode: mode ?? (commandPaletteOpen && seed ? 'create' : 'find'),
        }),
      setNotificationsDrawerOpen: (notificationsDrawerOpen) => set({ notificationsDrawerOpen }),
    }),
    {
      name: 'ustoz-ui',
      // v1 dropped the accent colour: the app has one indigo now. Older stored
      // states still carry `accent`; migrate keeps only what is still read.
      version: 1,
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<
          Pick<UiState, 'theme' | 'sidebarCollapsed' | 'showSunday' | 'defaultLessonMinutes'>
        >
        return {
          theme: state.theme ?? 'system',
          sidebarCollapsed: state.sidebarCollapsed ?? false,
          showSunday: state.showSunday ?? false,
          defaultLessonMinutes: state.defaultLessonMinutes ?? 45,
        } as UiState
      },
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        showSunday: state.showSunday,
        defaultLessonMinutes: state.defaultLessonMinutes,
      }),
    },
  ),
)
