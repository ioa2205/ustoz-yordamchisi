'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, call } from '@/lib/api/client'

export const accents = ['blue', 'emerald', 'amber', 'rose', 'violet', 'cyan', 'indigo', 'slate'] as const
export type Accent = (typeof accents)[number]
export type ThemeMode = 'light' | 'dark' | 'system'

interface UiState {
  theme: ThemeMode
  accent: Accent
  sidebarCollapsed: boolean
  commandPaletteOpen: boolean
  commandPaletteSeed: string
  notificationsDrawerOpen: boolean
  setTheme: (theme: ThemeMode) => void
  setAccent: (accent: Accent) => void
  setSidebarCollapsed: (collapsed: boolean) => void
  setCommandPaletteOpen: (open: boolean, seed?: string) => void
  setNotificationsDrawerOpen: (open: boolean) => void
}

let mirrorTimer: ReturnType<typeof setTimeout> | null = null

function mirrorPreferences(partial: Partial<Pick<UiState, 'theme' | 'accent'>>) {
  if (mirrorTimer) clearTimeout(mirrorTimer)
  mirrorTimer = setTimeout(async () => {
    const patch: { theme?: 'LIGHT' | 'DARK' | 'SYSTEM'; accentColor?: string } = {}
    if (partial.theme) patch.theme = partial.theme.toUpperCase() as 'LIGHT' | 'DARK' | 'SYSTEM'
    if (partial.accent) patch.accentColor = accentHex[partial.accent]
    // Auth middleware attaches the bearer; if no session, the request 401s
    // and we swallow it — the cookie-mirrored preference is still applied.
    await call(api.PATCH('/users/me/profile', { body: patch })).catch(() => undefined)
  }, 500)
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'system',
      accent: 'blue',
      sidebarCollapsed: false,
      commandPaletteOpen: false,
      commandPaletteSeed: '',
      notificationsDrawerOpen: false,
      setTheme: (theme) => {
        set({ theme })
        document.cookie = `app-theme=${theme}; path=/; max-age=31536000; samesite=lax`
        mirrorPreferences({ theme })
      },
      setAccent: (accent) => {
        set({ accent })
        document.cookie = `app-accent=${accent}; path=/; max-age=31536000; samesite=lax`
        mirrorPreferences({ accent })
      },
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setCommandPaletteOpen: (commandPaletteOpen, seed) =>
        set({ commandPaletteOpen, commandPaletteSeed: seed ?? '' }),
      setNotificationsDrawerOpen: (notificationsDrawerOpen) => set({ notificationsDrawerOpen }),
    }),
    {
      name: 'ustoz-ui',
      partialize: (state) => ({
        theme: state.theme,
        accent: state.accent,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    },
  ),
)

export const accentHex: Record<Accent, string> = {
  blue: '#2563eb',
  emerald: '#059669',
  amber: '#d97706',
  rose: '#e11d48',
  violet: '#7c3aed',
  cyan: '#0891b2',
  indigo: '#4f46e5',
  slate: '#475569',
}

export const accentHsl: Record<Accent, AccentPalette> = {
  blue: palette('214 100% 97%', '214 95% 93%', '213 97% 87%', '212 96% 78%', '213 94% 68%', '217 91% 60%', '221 83% 53%', '224 76% 48%', '226 71% 40%', '224 64% 33%'),
  emerald: palette('152 81% 96%', '149 80% 90%', '152 76% 80%', '156 72% 67%', '158 64% 52%', '160 84% 39%', '161 94% 30%', '163 94% 24%', '163 88% 20%', '164 86% 16%'),
  amber: palette('48 100% 96%', '48 96% 89%', '48 97% 77%', '46 97% 65%', '43 96% 56%', '38 92% 50%', '32 95% 44%', '26 90% 37%', '23 83% 31%', '22 78% 26%'),
  rose: palette('356 100% 97%', '356 100% 95%', '353 96% 90%', '353 96% 82%', '351 95% 71%', '350 89% 60%', '347 77% 50%', '345 83% 41%', '343 80% 35%', '342 75% 30%'),
  violet: palette('250 100% 98%', '251 91% 95%', '251 95% 92%', '252 95% 85%', '255 92% 76%', '258 90% 66%', '262 83% 58%', '263 70% 50%', '263 69% 42%', '264 67% 35%'),
  cyan: palette('183 100% 96%', '185 96% 90%', '186 94% 82%', '187 92% 69%', '188 86% 53%', '189 94% 43%', '192 91% 36%', '193 82% 31%', '194 70% 27%', '196 64% 24%'),
  indigo: palette('226 100% 97%', '226 100% 94%', '228 96% 89%', '230 94% 82%', '234 89% 74%', '239 84% 67%', '243 75% 59%', '245 58% 51%', '244 55% 41%', '242 47% 34%'),
  slate: palette('210 40% 98%', '210 40% 96%', '214 32% 91%', '213 27% 84%', '215 20% 65%', '215 16% 47%', '215 19% 35%', '215 25% 27%', '217 33% 17%', '222 47% 11%'),
}

type AccentStep = '50' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900'
type AccentPalette = Record<AccentStep, string>

function palette(...values: [string, string, string, string, string, string, string, string, string, string]): AccentPalette {
  return Object.fromEntries(
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((step, index) => [
      String(step),
      values[index],
    ]),
  ) as AccentPalette
}
