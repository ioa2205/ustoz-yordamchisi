/**
 * Phase 16 — gradebook bulk paste. Verifies the spreadsheet-paste parser and
 * that a 5x5 block routes to a single bare-array POST /grades/bulk.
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

describe('parsePasteGrid', () => {
  it('parses a 5x5 tab/newline block into a 5x5 matrix', async () => {
    const { parsePasteGrid } = await import('@/features/grades/gradebook-paste')
    const block = Array.from({ length: 5 }, (_, r) =>
      Array.from({ length: 5 }, (_, c) => String(r * 5 + c)).join('\t'),
    ).join('\n')
    const matrix = parsePasteGrid(block)
    expect(matrix).toHaveLength(5)
    expect(matrix.every((row) => row.length === 5)).toBe(true)
    expect(matrix[0]).toEqual(['0', '1', '2', '3', '4'])
  })

  it('drops a single trailing newline', async () => {
    const { parsePasteGrid } = await import('@/features/grades/gradebook-paste')
    expect(parsePasteGrid('90\t80\n')).toEqual([['90', '80']])
  })
})

describe('parsePastedCell (grade-loss guard)', () => {
  it('writes a rounded score for numeric cells', async () => {
    const { parsePastedCell } = await import('@/features/grades/gradebook-paste')
    expect(parsePastedCell('85')).toEqual({ write: true, score: 85 })
    expect(parsePastedCell(' 90.7 ')).toEqual({ write: true, score: 91 })
    expect(parsePastedCell('0')).toEqual({ write: true, score: 0 })
  })

  it('skips blank cells (never clears an existing grade)', async () => {
    const { parsePastedCell } = await import('@/features/grades/gradebook-paste')
    expect(parsePastedCell('')).toEqual({ write: false })
    expect(parsePastedCell('   ')).toEqual({ write: false })
  })

  it('skips non-numeric cells instead of overwriting with null', async () => {
    const { parsePastedCell } = await import('@/features/grades/gradebook-paste')
    expect(parsePastedCell('absent')).toEqual({ write: false })
    expect(parsePastedCell('N/A')).toEqual({ write: false })
    expect(parsePastedCell('—')).toEqual({ write: false })
    expect(parsePastedCell('Comments')).toEqual({ write: false })
  })
})

describe('useBulkGrades', () => {
  it('POSTs the mapped rows as a bare array to /grades/bulk', async () => {
    let url = ''
    let method = ''
    let body: unknown = null
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = input instanceof Request ? input : new Request(String(input), init)
      url = req.url
      method = req.method
      body = await req
        .clone()
        .json()
        .catch(() => null)
      return new Response(JSON.stringify({ ok: [], failed: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as never

    const { useBulkGrades } = await import('@/features/grades/hooks')
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const { result } = renderHook(() => useBulkGrades('class-1'), { wrapper: wrapper(client) })

    const rows = [
      { assignmentId: 'a1', studentId: 's1', score: 90 },
      { assignmentId: 'a1', studentId: 's2', score: 75 },
    ]
    result.current.mutate(rows)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(url).toMatch(/\/grades\/bulk$/)
    expect(method).toBe('POST')
    expect(Array.isArray(body)).toBe(true)
    expect(body).toHaveLength(2)
    expect((body as Array<{ score: number }>)[0]).toMatchObject({
      assignmentId: 'a1',
      studentId: 's1',
      score: 90,
    })
  })
})
