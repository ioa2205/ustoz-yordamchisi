import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

// cmdk + Radix expect browser APIs jsdom doesn't ship. Polyfill them before any
// component renders so the dialog/list mount cleanly.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}
if (!('scrollIntoView' in HTMLElement.prototype)) {
  // jsdom stubs many layout APIs as no-ops; scrollIntoView is missing.
  HTMLElement.prototype.scrollIntoView = () => {}
}

// ── Mocks (hoisted above the source import) ──────────────────────────────────

// next-intl: return a translator that yields a stable, human-readable string per
// key so we can assert on visible text. Interpolation params (e.g. {mode}) are
// appended so the toggle-theme label is still distinguishable.
vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) => {
    const fn = (key: string, params?: Record<string, unknown>) => {
      const base = `${namespace}.${key}`
      if (params && Object.keys(params).length > 0) {
        return `${base}:${Object.values(params).join(',')}`
      }
      return base
    }
    return fn as unknown as ReturnType<typeof import('next-intl').useTranslations>
  },
}))

// Shared spy holders. `vi.hoisted` makes these available inside the hoisted
// `vi.mock` factories below without the "cannot access before initialization"
// trap that bites plain module-level consts.
const { routerMock, getSessionMock, callMock, apiGet } = vi.hoisted(() => ({
  routerMock: { push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() },
  getSessionMock: vi.fn<[], Promise<unknown>>(async () => null),
  callMock: vi.fn<[unknown], Promise<unknown>>(async () => ({})),
  apiGet: vi.fn(async (..._args: unknown[]) => ({ data: {}, response: { ok: true, status: 200 } })),
}))

// next/navigation: a router whose methods are spies shared across the test.
vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

// next-auth: kept mocked (and harmless) for any transitive import. The students
// search no longer calls getSession — it now goes through the shared api client
// like library/classrooms, so the impersonation/auth middleware applies.
vi.mock('next-auth/react', () => ({
  getSession: () => getSessionMock(),
}))

// API client: `call` unwraps; `api.GET` is the openapi-fetch surface. The
// library/classrooms queries go through these.
vi.mock('@/lib/api/client', () => ({
  api: { GET: apiGet, POST: vi.fn(), PATCH: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
  call: (arg: unknown) => callMock(arg),
}))

// Imported after the mocks so it resolves the mocked modules.
import { CommandPalette } from '@/components/command/CommandPalette'
import { useUiStore } from '@/stores/ui-store'

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

function openPalette(seed = ''): void {
  act(() => {
    useUiStore.getState().setCommandPaletteOpen(true, seed)
  })
}

function closePalette(): void {
  act(() => {
    useUiStore.getState().setCommandPaletteOpen(false)
  })
}

const PLACEHOLDER = 'common.cmd.placeholder'

beforeEach(() => {
  // Reset store so each test starts closed with a clean theme.
  act(() => {
    useUiStore.setState({ commandPaletteOpen: false, commandPaletteSeed: '', theme: 'system' })
  })
  routerMock.push.mockClear()
  routerMock.refresh.mockClear()
  callMock.mockReset()
  callMock.mockResolvedValue({})
  apiGet.mockClear()
  getSessionMock.mockReset()
  getSessionMock.mockResolvedValue(null)
})

afterEach(() => {
  cleanup()
  closePalette()
})

describe('CommandPalette', () => {
  it('renders nothing while the ui-store reports the palette closed', () => {
    render(<CommandPalette />, { wrapper: wrapper() })
    // Radix Dialog keeps content out of the DOM when closed.
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).not.toBeInTheDocument()
    expect(screen.queryByText('common.cmd.actions')).not.toBeInTheDocument()
  })

  it('renders the search input and navigation items when opened', () => {
    render(<CommandPalette />, { wrapper: wrapper() })
    openPalette()

    // The translated placeholder marks the CommandInput.
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toBeInTheDocument()

    // Group headings render.
    expect(screen.getByText('common.cmd.actions')).toBeInTheDocument()
    expect(screen.getByText('common.cmd.language')).toBeInTheDocument()
    expect(screen.getByText('common.cmd.navigate')).toBeInTheDocument()

    // A handful of nav items (from the `nav` namespace) render as options.
    expect(screen.getByText('nav.dashboard')).toBeInTheDocument()
    expect(screen.getByText('nav.library')).toBeInTheDocument()
    expect(screen.getByText('nav.settings')).toBeInTheDocument()

    // Action items render too.
    expect(screen.getByText('common.cmd.newLesson')).toBeInTheDocument()
  })

  it('seeds the input value when opened with a seed', () => {
    render(<CommandPalette />, { wrapper: wrapper() })
    openPalette('algebra')
    const input = screen.getByPlaceholderText(PLACEHOLDER) as HTMLInputElement
    expect(input.value).toBe('algebra')
  })

  it('navigates and closes the palette when a nav item is selected', () => {
    render(<CommandPalette />, { wrapper: wrapper() })
    openPalette()

    fireEvent.click(screen.getByText('nav.dashboard'))

    expect(routerMock.push).toHaveBeenCalledWith('/dashboard')
    // run() flips the store closed; the input unmounts.
    expect(useUiStore.getState().commandPaletteOpen).toBe(false)
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).not.toBeInTheDocument()
  })

  it('toggles the theme via the toggle-theme action and closes', () => {
    render(<CommandPalette />, { wrapper: wrapper() })
    openPalette()

    // From 'system' the next theme is 'light'; label carries the param.
    fireEvent.click(screen.getByText('common.cmd.toggleTheme:light'))

    expect(useUiStore.getState().theme).toBe('light')
    expect(useUiStore.getState().commandPaletteOpen).toBe(false)
  })

  it('does not run the search queries until at least 2 characters are debounced', async () => {
    vi.useFakeTimers()
    try {
      render(<CommandPalette />, { wrapper: wrapper() })
      openPalette()

      const input = screen.getByPlaceholderText(PLACEHOLDER)
      fireEvent.change(input, { target: { value: 'a' } })

      // Flush the 200ms debounce; one char stays below the >=2 threshold.
      act(() => {
        vi.advanceTimersByTime(250)
      })

      expect(callMock).not.toHaveBeenCalled()
      expect(apiGet).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('fires the debounced library/classroom search once >=2 chars settle', async () => {
    vi.useFakeTimers()
    try {
      // call() resolves with empty payloads so the queryFns map to [].
      callMock.mockResolvedValue({})
      render(<CommandPalette />, { wrapper: wrapper() })
      openPalette()

      const input = screen.getByPlaceholderText(PLACEHOLDER)
      fireEvent.change(input, { target: { value: 'math' } })

      // Advance past the 200ms debounce so `debounced` becomes "math".
      act(() => {
        vi.advanceTimersByTime(250)
      })

      // The enabled (>=2 char) queries flush their queryFns on the macrotask
      // queue; run pending timers/microtasks under fake timers.
      await act(async () => {
        await vi.runOnlyPendingTimersAsync()
      })

      // library + classrooms both go through call(api.GET(...)).
      expect(callMock).toHaveBeenCalled()
      expect(apiGet).toHaveBeenCalled()
      // The library endpoint is queried with the debounced term.
      const libCall = apiGet.mock.calls.find((c) => c[0] === '/library')
      expect(libCall).toBeTruthy()
      // The students search now goes through the shared client too (api.GET),
      // not a raw getSession-authed fetch.
      expect(apiGet.mock.calls.some((c) => c[0] === '/students')).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('renders the library results group once the query resolves with a hit', async () => {
    // api.GET tags its (async) result with the requested path so callMock can
    // branch on which endpoint was queried.
    apiGet.mockImplementation(async (path: unknown) => ({
      data: {},
      response: { ok: true, status: 200 },
      __path: path,
    }))
    // The component passes the api.GET(...) PROMISE to call(); await it to reach
    // the tagged payload, then return the unwrapped shape each queryFn expects.
    // Only the library endpoint yields a hit; classrooms/students stay empty.
    callMock.mockImplementation(async (p: unknown) => {
      const resolved = (await p) as { __path?: string }
      if (resolved && resolved.__path === '/library') {
        return { items: [{ id: 'L1', title: 'Algebra Basics', type: 'WORKSHEET', subject: 'Math' }] }
      }
      return {}
    })

    render(<CommandPalette />, { wrapper: wrapper() })
    // Seed the full label so cmdk's fuzzy filter keeps the result group visible.
    openPalette('Algebra Basics')

    // The library results heading only renders when libraryHits.length > 0,
    // i.e. the >=2-char query ran, call(api.GET('/library', ...)) resolved, and
    // the queryFn mapped the payload into a SearchHit. Asserting the heading is
    // a deterministic proxy for that whole data path. (cmdk's per-item filter
    // registration is unreliable under jsdom for items that mount after the
    // initial render, so we avoid asserting on the individual item node.)
    await waitFor(
      () => {
        expect(screen.getByText('common.cmd.library')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )

    // The library endpoint was queried with the seeded term, and the students
    // search now runs through the shared client (api.GET) too.
    expect(apiGet.mock.calls.some((c) => c[0] === '/library')).toBe(true)
    expect(apiGet.mock.calls.some((c) => c[0] === '/students')).toBe(true)

    // The classrooms/students result groups stay absent (their queries returned
    // empty lists), confirming the per-group conditional rendering.
    expect(screen.queryByText('common.cmd.classrooms')).not.toBeInTheDocument()
    expect(screen.queryByText('common.cmd.students')).not.toBeInTheDocument()
  })

  it('shows the empty-state copy that matches the enabled flag', async () => {
    // cmdk only mounts CommandEmpty's text once zero items survive its filter.
    // We drive that by typing a >=2-char term that matches no nav/action item
    // and yields no hits, so the enabled branch ("noResults") renders.
    callMock.mockResolvedValue({})
    render(<CommandPalette />, { wrapper: wrapper() })
    openPalette()

    const input = screen.getByPlaceholderText(PLACEHOLDER)
    fireEvent.change(input, { target: { value: 'zzqxwvno' } })

    await waitFor(() => {
      expect(screen.getByText('common.cmd.noResults')).toBeInTheDocument()
    })
    // The pre-query hint is the opposite branch and must not show here.
    expect(screen.queryByText('common.cmd.startTyping')).not.toBeInTheDocument()
  })
})
