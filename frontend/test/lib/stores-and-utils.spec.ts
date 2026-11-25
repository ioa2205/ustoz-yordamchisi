import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// ui-store.ts imports the API client at module load (it debounces a profile
// PATCH after setTheme). Mock it so the store is hermetic and we can
// assert the mirrored request shape without a network/auth dependency.
vi.mock('@/lib/api/client', () => ({
  api: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
  call: vi.fn(),
}))

import { api, call } from '@/lib/api/client'
import { useUiStore, type ThemeMode } from '@/stores/ui-store'

// A snapshot of the store's initial state so every test starts from defaults
// even though the persist middleware shares one module-level store instance.
const DEFAULTS = {
  theme: 'system' as ThemeMode,
  sidebarCollapsed: false,
  showSunday: false,
  defaultLessonMinutes: 45,
  commandPaletteOpen: false,
  commandPaletteSeed: '',
  notificationsDrawerOpen: false,
}

function resetStore() {
  // Preserve the action functions; only reset the data fields.
  useUiStore.setState({ ...DEFAULTS })
}

function clearCookies() {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim()
    if (name) {
      document.cookie = `${name}=; path=/; max-age=0`
    }
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(undefined)
  ;(api.PATCH as unknown as ReturnType<typeof vi.fn>).mockReturnValue(
    Promise.resolve({ data: undefined, response: { ok: true } }),
  )
  resetStore()
  clearCookies()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useUiStore — initial state', () => {
  it('exposes the documented defaults', () => {
    const s = useUiStore.getState()
    expect(s.theme).toBe('system')
    expect(s.sidebarCollapsed).toBe(false)
    expect(s.showSunday).toBe(false)
    expect(s.defaultLessonMinutes).toBe(45)
    expect(s.commandPaletteOpen).toBe(false)
    expect(s.commandPaletteSeed).toBe('')
    expect(s.notificationsDrawerOpen).toBe(false)
  })
})

describe('useUiStore — sidebar', () => {
  it('setSidebarCollapsed toggles between true and false', () => {
    useUiStore.getState().setSidebarCollapsed(true)
    expect(useUiStore.getState().sidebarCollapsed).toBe(true)

    useUiStore.getState().setSidebarCollapsed(false)
    expect(useUiStore.getState().sidebarCollapsed).toBe(false)
  })
})

describe('useUiStore — notifications drawer', () => {
  it('setNotificationsDrawerOpen opens and closes the drawer', () => {
    useUiStore.getState().setNotificationsDrawerOpen(true)
    expect(useUiStore.getState().notificationsDrawerOpen).toBe(true)

    useUiStore.getState().setNotificationsDrawerOpen(false)
    expect(useUiStore.getState().notificationsDrawerOpen).toBe(false)
  })
})

describe('useUiStore — command palette', () => {
  it('opens with a seed and clears the seed when no seed is given', () => {
    useUiStore.getState().setCommandPaletteOpen(true, 'lesson plan')
    expect(useUiStore.getState().commandPaletteOpen).toBe(true)
    expect(useUiStore.getState().commandPaletteSeed).toBe('lesson plan')

    // Re-open with no seed argument -> seed resets to ''.
    useUiStore.getState().setCommandPaletteOpen(true)
    expect(useUiStore.getState().commandPaletteOpen).toBe(true)
    expect(useUiStore.getState().commandPaletteSeed).toBe('')
  })

  it('closes the palette', () => {
    useUiStore.getState().setCommandPaletteOpen(true, 'x')
    useUiStore.getState().setCommandPaletteOpen(false)
    expect(useUiStore.getState().commandPaletteOpen).toBe(false)
    // Closing without a seed argument also resets the seed to ''.
    expect(useUiStore.getState().commandPaletteSeed).toBe('')
  })

  it('reflects state updates through the React hook binding', () => {
    const { result } = renderHook(() => useUiStore())
    expect(result.current.commandPaletteOpen).toBe(false)

    act(() => {
      result.current.setCommandPaletteOpen(true, 'seeded')
    })

    expect(result.current.commandPaletteOpen).toBe(true)
    expect(result.current.commandPaletteSeed).toBe('seeded')
  })
})

describe('useUiStore — setTheme', () => {
  it('updates state and writes the app-theme cookie', () => {
    vi.useFakeTimers()
    useUiStore.getState().setTheme('dark')

    expect(useUiStore.getState().theme).toBe('dark')
    expect(document.cookie).toContain('app-theme=dark')
  })

  it('debounces and mirrors the preference to the profile endpoint (uppercased)', async () => {
    vi.useFakeTimers()
    useUiStore.getState().setTheme('dark')

    // Nothing fired yet — the mirror is debounced 500ms.
    expect(api.PATCH).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(500)

    expect(api.PATCH).toHaveBeenCalledTimes(1)
    expect(api.PATCH).toHaveBeenCalledWith('/users/me/profile', {
      body: { theme: 'DARK' },
    })
    expect(call).toHaveBeenCalledTimes(1)
  })

  it('debounce collapses rapid theme changes into a single mirrored call', async () => {
    vi.useFakeTimers()
    const store = useUiStore.getState()
    store.setTheme('dark')
    store.setTheme('light')
    store.setTheme('system')

    await vi.advanceTimersByTimeAsync(500)

    // Only the last change survives the debounce window.
    expect(api.PATCH).toHaveBeenCalledTimes(1)
    expect(api.PATCH).toHaveBeenCalledWith('/users/me/profile', {
      body: { theme: 'SYSTEM' },
    })
    expect(useUiStore.getState().theme).toBe('system')
  })

  it('swallows a rejected mirror request without throwing', async () => {
    vi.useFakeTimers()
    ;(call as unknown as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('401'))

    useUiStore.getState().setTheme('light')
    // advanceTimersByTimeAsync flushes the debounce + the rejected microtask;
    // the production code's .catch(() => undefined) absorbs it, so awaiting here
    // must not throw an unhandled rejection.
    await vi.advanceTimersByTimeAsync(500)
    expect(call).toHaveBeenCalledTimes(1)
    expect(useUiStore.getState().theme).toBe('light')
  })
})

describe('useUiStore — persisted state', () => {
  it('stores theme, rail state, showSunday, and defaultLessonMinutes', () => {
    useUiStore.getState().setSidebarCollapsed(true)
    useUiStore.getState().setShowSunday(true)
    useUiStore.getState().setDefaultLessonMinutes(60)
    const stored = JSON.parse(localStorage.getItem('ustoz-ui') ?? '{}') as {
      state?: Record<string, unknown>
      version?: number
    }
    expect(stored.version).toBe(1)
    expect(Object.keys(stored.state ?? {}).sort()).toEqual([
      'defaultLessonMinutes',
      'showSunday',
      'sidebarCollapsed',
      'theme',
    ])
    expect(stored.state?.showSunday).toBe(true)
    expect(stored.state?.defaultLessonMinutes).toBe(60)
  })

  it('drops the retired accent colour from an older saved state and defaults showSunday and defaultLessonMinutes', async () => {
    localStorage.setItem(
      'ustoz-ui',
      JSON.stringify({ state: { theme: 'dark', accent: 'rose', sidebarCollapsed: true }, version: 0 }),
    )
    await useUiStore.persist.rehydrate()
    const state = useUiStore.getState() as unknown as Record<string, unknown>
    expect(state.theme).toBe('dark')
    expect(state.sidebarCollapsed).toBe(true)
    expect(state.showSunday).toBe(false)
    expect(state.defaultLessonMinutes).toBe(45)
    expect(state.accent).toBeUndefined()
  })
})

describe('lib/env — apiBaseUrl', () => {
  const ORIGINAL = process.env.NEXT_PUBLIC_API_BASE_URL

  afterEach(() => {
    if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL
    else process.env.NEXT_PUBLIC_API_BASE_URL = ORIGINAL
  })

  it('falls back to localhost when NEXT_PUBLIC_API_BASE_URL is unset', async () => {
    delete process.env.NEXT_PUBLIC_API_BASE_URL
    const { env } = await import('@/lib/env')
    expect(env.apiBaseUrl()).toBe('http://localhost:3001/api/v1')
  })

  it('returns NEXT_PUBLIC_API_BASE_URL when set', async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = 'https://api.example.com/api/v1'
    const { env } = await import('@/lib/env')
    expect(env.apiBaseUrl()).toBe('https://api.example.com/api/v1')
  })
})

describe('lib/env — serverApiBaseUrl', () => {
  const ORIG_INTERNAL = process.env.BACKEND_INTERNAL_URL
  const ORIG_PUBLIC = process.env.NEXT_PUBLIC_API_BASE_URL

  afterEach(() => {
    if (ORIG_INTERNAL === undefined) delete process.env.BACKEND_INTERNAL_URL
    else process.env.BACKEND_INTERNAL_URL = ORIG_INTERNAL
    if (ORIG_PUBLIC === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL
    else process.env.NEXT_PUBLIC_API_BASE_URL = ORIG_PUBLIC
  })

  it('prefers BACKEND_INTERNAL_URL', async () => {
    process.env.BACKEND_INTERNAL_URL = 'http://backend:3001/api/v1'
    process.env.NEXT_PUBLIC_API_BASE_URL = 'https://public.example.com/api/v1'
    const { env } = await import('@/lib/env')
    expect(env.serverApiBaseUrl()).toBe('http://backend:3001/api/v1')
  })

  it('falls back to NEXT_PUBLIC_API_BASE_URL when no internal URL is set', async () => {
    delete process.env.BACKEND_INTERNAL_URL
    process.env.NEXT_PUBLIC_API_BASE_URL = 'https://public.example.com/api/v1'
    const { env } = await import('@/lib/env')
    expect(env.serverApiBaseUrl()).toBe('https://public.example.com/api/v1')
  })

  it('falls back to the localhost default when nothing is set', async () => {
    delete process.env.BACKEND_INTERNAL_URL
    delete process.env.NEXT_PUBLIC_API_BASE_URL
    const { env } = await import('@/lib/env')
    expect(env.serverApiBaseUrl()).toBe('http://localhost:3001/api/v1')
  })
})

describe('lib/env — other accessors', () => {
  it('siteUrl strips a trailing slash and defaults to localhost:3000', async () => {
    const orig = process.env.NEXT_PUBLIC_SITE_URL
    try {
      delete process.env.NEXT_PUBLIC_SITE_URL
      let { env } = await import('@/lib/env')
      expect(env.siteUrl()).toBe('http://localhost:3000')

      process.env.NEXT_PUBLIC_SITE_URL = 'https://ustozyordamchisi.uz/'
      ;({ env } = await import('@/lib/env'))
      expect(env.siteUrl()).toBe('https://ustozyordamchisi.uz')
    } finally {
      if (orig === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
      else process.env.NEXT_PUBLIC_SITE_URL = orig
    }
  })

  it('authUrl, turnstileSiteKey and plausibleDomain resolve their defaults', async () => {
    const origAuth = process.env.AUTH_URL
    const origTurnstile = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
    const origPlausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN
    try {
      delete process.env.AUTH_URL
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
      delete process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN
      const { env } = await import('@/lib/env')
      expect(env.authUrl()).toBe('http://localhost:3000')
      expect(env.turnstileSiteKey()).toBe('')
      expect(env.plausibleDomain()).toBe('')
    } finally {
      if (origAuth === undefined) delete process.env.AUTH_URL
      else process.env.AUTH_URL = origAuth
      if (origTurnstile === undefined) delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
      else process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = origTurnstile
      if (origPlausible === undefined) delete process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN
      else process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN = origPlausible
    }
  })

  it('authSecret throws when AUTH_SECRET is missing', async () => {
    const orig = process.env.AUTH_SECRET
    try {
      delete process.env.AUTH_SECRET
      const { env } = await import('@/lib/env')
      expect(() => env.authSecret()).toThrow(/AUTH_SECRET/)

      process.env.AUTH_SECRET = 'a-secret'
      expect(env.authSecret()).toBe('a-secret')
    } finally {
      if (orig === undefined) delete process.env.AUTH_SECRET
      else process.env.AUTH_SECRET = orig
    }
  })
})
