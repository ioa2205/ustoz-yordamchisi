/**
 * Phase 16 — gradebook cell editing. Keyboard navigation, commit/cancel, and
 * the reason-on-edit modal that fires a PATCH when an existing grade changes.
 *
 * The gradebook matrix is seeded into the query cache (jsdom has no layout, and
 * we want a deterministic first render); the row virtualizer is mocked to render
 * every row so cells are present to drive with the keyboard.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider } from 'next-intl'
import classroomMessages from '../../messages/en/classroom.json'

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
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: (opts: { count: number }) => ({
    getTotalSize: () => opts.count * 40,
    getVirtualItems: () =>
      Array.from({ length: opts.count }, (_, index) => ({ index, start: index * 40, size: 40, key: index })),
    scrollToIndex: () => {},
  }),
}))

let originalFetch: typeof fetch
beforeEach(() => {
  originalFetch = globalThis.fetch
})
afterEach(() => {
  globalThis.fetch = originalFetch
  vi.resetModules()
  vi.clearAllMocks()
})

const ASSIGNMENT = {
  id: 'a1',
  classroomId: 'class-1',
  topicId: null,
  categoryId: null,
  title: 'HW1',
  description: null,
  type: 'HOMEWORK',
  maxScore: 100,
  assignedAt: null,
  dueAt: null,
  isPublished: true,
  standardIds: [],
  createdAt: '',
  updatedAt: '',
}

type Call = { url: string; method: string; body: unknown }

function installFetch(): Call[] {
  const calls: Call[] = []
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(String(input), init)
    const url = req.url
    const body = await req
      .clone()
      .json()
      .catch(() => null)
    calls.push({ url, method: req.method, body })
    const json = (data: unknown) =>
      new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } })
    if (/\/grades\/[^/]+$/.test(url)) return json({ id: 'g1', assignmentId: 'a1', studentId: 's1', score: 90 })
    if (url.endsWith('/grades')) return json({ id: 'g2', assignmentId: 'a1', studentId: 's1', score: 85 })
    if (url.includes('/grade-categories')) return json([])
    if (url.includes('/risk-scores')) return json({ data: [], pageInfo: { nextCursor: null } })
    if (url.includes('/gradebook'))
      return json({ students: [{ id: 's1', fullName: 'Ann' }], assignments: [ASSIGNMENT], grades: [], pageInfo: { nextCursor: null } })
    return json({})
  }) as never
  return calls
}

async function renderGrid(seedGrades: unknown[]) {
  const { GradebookGrid } = await import('@/features/grades/GradebookGrid')
  const { qk } = await import('@/lib/query/keys')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  })
  // Seed the matrix so the grid renders deterministically without an initial fetch.
  client.setQueryData(qk.classrooms.gradebook('class-1'), {
    pages: [{ students: [{ id: 's1', fullName: 'Ann' }], assignments: [ASSIGNMENT], grades: seedGrades, pageInfo: { nextCursor: null } }],
    pageParams: [null],
  })
  const utils = render(
    <NextIntlClientProvider locale="en" messages={{ classroom: classroomMessages }}>
      <QueryClientProvider client={client}>
        <GradebookGrid classroomId="class-1" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await screen.findByText('HW1')
  const grid = utils.container.querySelector('div[tabindex="0"]') as HTMLElement
  return { grid, container: utils.container }
}

async function beginEdit(grid: HTMLElement, container: HTMLElement, firstKey: string) {
  fireEvent.keyDown(grid, { key: 'ArrowDown' }) // select first cell
  fireEvent.keyDown(grid, { key: firstKey }) // begin editing
  let input: HTMLInputElement | null = null
  await waitFor(() => {
    input = container.querySelector('input')
    expect(input).toBeTruthy()
  })
  return input as unknown as HTMLInputElement
}

describe('GradebookGrid editing', () => {
  it('commits a new grade via keyboard (POST /grades)', async () => {
    const calls = installFetch()
    const { grid, container } = await renderGrid([])
    const input = await beginEdit(grid, container, '8')
    fireEvent.change(input, { target: { value: '85' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      const post = calls.find((c) => c.method === 'POST' && c.url.endsWith('/grades'))
      expect(post).toBeTruthy()
      expect(post?.body).toMatchObject({ assignmentId: 'a1', studentId: 's1', score: 85 })
    })
  })

  it('cancels an edit on Escape without writing', async () => {
    const calls = installFetch()
    const { grid, container } = await renderGrid([])
    const input = await beginEdit(grid, container, '7')
    fireEvent.change(input, { target: { value: '77' } })
    fireEvent.keyDown(input, { key: 'Escape' })

    await waitFor(() => expect(container.querySelector('input')).toBeNull())
    expect(calls.some((c) => c.method === 'POST' && c.url.endsWith('/grades'))).toBe(false)
  })

  it('opens the reason modal when editing an existing grade and PATCHes on save', async () => {
    const calls = installFetch()
    const { grid, container } = await renderGrid([
      { id: 'g1', assignmentId: 'a1', studentId: 's1', score: 50, feedback: null, createdAt: '', updatedAt: '' },
    ])
    const input = await beginEdit(grid, container, '9')
    fireEvent.change(input, { target: { value: '90' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await screen.findByText('Reason for change')
    expect(calls.some((c) => c.url.includes('/grades/g1'))).toBe(false)

    fireEvent.click(screen.getByText('Save change'))
    await waitFor(() => {
      const patch = calls.find((c) => c.method === 'PATCH' && c.url.includes('/grades/g1'))
      expect(patch).toBeTruthy()
      expect(patch?.body).toMatchObject({ score: 90, reason: 'CORRECTION' })
    })
  })
})

describe('classifyEdit', () => {
  it('classifies new / changed / unchanged cells', async () => {
    const { classifyEdit } = await import('@/features/grades/gradebook-compute')
    expect(classifyEdit(undefined, 80)).toBe('upsert')
    expect(classifyEdit(null, 80)).toBe('upsert')
    expect(classifyEdit(50, 90)).toBe('reason')
    expect(classifyEdit(50, 50)).toBe('noop')
  })
})
