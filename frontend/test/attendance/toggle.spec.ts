/**
 * Phase 16 — attendance optimistic toggle. One tap flips the roster cache
 * immediately; a server error rolls it back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

vi.mock('next-auth/react', () => ({
  getSession: vi.fn().mockResolvedValue({ accessToken: 't' }),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('@/lib/env', () => ({
  env: {
    apiBaseUrl: () => 'http://api.test/api/v1',
    serverApiBaseUrl: () => 'http://api.test/api/v1',
  },
}))

let originalFetch: typeof fetch
beforeEach(() => {
  originalFetch = globalThis.fetch
})
afterEach(() => {
  globalThis.fetch = originalFetch
  vi.resetModules()
})

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

const DATE = '2026-05-29'
type RosterRow = { studentId: string; fullName: string; status: string | null; note: string | null; recordId: string | null }
const seedRoster = (rows: RosterRow[]) => ({ classroomId: 'class-1', date: DATE, roster: rows })
const findStatus = (data: unknown, id: string) =>
  (data as { roster: RosterRow[] }).roster.find((r) => r.studentId === id)?.status ?? null

describe('useUpsertAttendance', () => {
  it('optimistically flips a roster entry on tap', async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ date: DATE, entries: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    ) as never

    const { useUpsertAttendance } = await import('@/features/attendance/hooks')
    const { qk } = await import('@/lib/query/keys')
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const key = qk.classrooms.attendance('class-1', DATE)
    client.setQueryData(
      key,
      seedRoster([
        { studentId: 's1', fullName: 'Ann', status: null, note: null, recordId: null },
        { studentId: 's2', fullName: 'Bo', status: 'ABSENT', note: null, recordId: null },
      ]),
    )

    const { result } = renderHook(() => useUpsertAttendance('class-1'), { wrapper: wrapper(client) })
    result.current.mutate({ date: DATE, entries: [{ studentId: 's1', status: 'PRESENT' }] })

    await waitFor(() => expect(findStatus(client.getQueryData(key), 's1')).toBe('PRESENT'))
    expect(findStatus(client.getQueryData(key), 's2')).toBe('ABSENT')
  })

  it('reverts the optimistic flip when the server errors', async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { code: 'BOOM', message: 'no' } }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        }),
    ) as never

    const { useUpsertAttendance } = await import('@/features/attendance/hooks')
    const { qk } = await import('@/lib/query/keys')
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
    })
    const key = qk.classrooms.attendance('class-1', DATE)
    client.setQueryData(
      key,
      seedRoster([{ studentId: 's1', fullName: 'Ann', status: null, note: null, recordId: null }]),
    )

    const { result } = renderHook(() => useUpsertAttendance('class-1'), { wrapper: wrapper(client) })
    result.current.mutate({ date: DATE, entries: [{ studentId: 's1', status: 'PRESENT' }] })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(findStatus(client.getQueryData(key), 's1')).toBe(null)
  })
})
