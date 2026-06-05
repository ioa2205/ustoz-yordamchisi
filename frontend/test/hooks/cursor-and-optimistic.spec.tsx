/**
 * Cursor pagination + optimistic-update hooks for the gradebook.
 *
 * The repo has no `useInfiniteCursor` / `useOptimisticToggle`; the real
 * equivalents live in features/grades/hooks:
 *   - useGradebook        — useInfiniteQuery, cursor-paginated by student
 *                           (page.pageInfo.nextCursor drives getNextPageParam)
 *   - useUpsertGrade      — optimistic create/overwrite of a cell
 *   - useUpdateGrade      — optimistic edit of an existing cell (PATCH + reason)
 *
 * We mock the API client (api/call) so no network/DB is touched, wrap hooks in a
 * QueryClient, and for the optimistic mutations seed the gradebook cache via
 * qc.setQueryData on qk.classrooms.gradebook(classroomId) — the exact key the
 * production patchGradebook() reads/writes.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

vi.mock('@/lib/api/client', () => ({
  api: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
  call: vi.fn(),
}))

import { api, call } from '@/lib/api/client'
import {
  useGradebook,
  useUpsertGrade,
  useUpdateGrade,
  flattenGradebook,
} from '@/features/grades/hooks'
import { qk } from '@/lib/query/keys'

const CLASS_ID = 'class-1'

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
}

function makeWrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

const STUDENT = (id: string, fullName: string) =>
  ({ id, fullName }) as never

const PAGE = (
  students: ReturnType<typeof STUDENT>[],
  grades: unknown[],
  nextCursor: string | null,
) =>
  ({
    students,
    assignments: [{ id: 'a1', title: 'HW1' } as never],
    grades,
    pageInfo: { nextCursor },
  }) as never

const GRADE = (over: Record<string, unknown> = {}) => ({
  id: 'g1',
  assignmentId: 'a1',
  studentId: 's1',
  score: 50,
  feedback: null,
  createdAt: '',
  updatedAt: '',
  ...over,
})

/** A controllable promise so we can assert state while a mutation is in flight. */
function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  // resetAllMocks (not clearAllMocks) also drains any leftover
  // mockResolvedValueOnce queue so tests can't bleed into each other.
  vi.resetAllMocks()
})

describe('useGradebook (cursor pagination)', () => {
  it('fetches the first page (cursor omitted) and exposes fetchNextPage/hasNextPage', async () => {
    ;(call as any).mockResolvedValueOnce(
      PAGE([STUDENT('s1', 'Ann')], [], 'cursor-2'),
    )

    const { result } = renderHook(() => useGradebook(CLASS_ID), {
      wrapper: makeWrapper(makeClient()),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    // First page landed.
    expect(result.current.data?.pages[0].pageInfo.nextCursor).toBe('cursor-2')
    // nextCursor present => another page is available.
    expect(result.current.hasNextPage).toBe(true)
    expect(typeof result.current.fetchNextPage).toBe('function')

    // First fetch sent limit=100 and NO cursor.
    expect(call).toHaveBeenCalledTimes(1)
    const firstArgs = (api.GET as any).mock.calls[0]
    expect(firstArgs[0]).toBe('/classrooms/{id}/gradebook')
    expect(firstArgs[1].params.path).toEqual({ id: CLASS_ID })
    expect(firstArgs[1].params.query).toEqual({ limit: 100 })
  })

  it('loads the next page using the previous page nextCursor as the cursor param', async () => {
    ;(call as any)
      .mockResolvedValueOnce(PAGE([STUDENT('s1', 'Ann')], [], 'cursor-2'))
      .mockResolvedValueOnce(PAGE([STUDENT('s2', 'Bob')], [], null))

    const { result } = renderHook(() => useGradebook(CLASS_ID), {
      wrapper: makeWrapper(makeClient()),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2), {
      timeout: 3000,
    })

    // Second request carried the cursor returned by page 1.
    expect(call).toHaveBeenCalledTimes(2)
    const secondArgs = (api.GET as any).mock.calls[1]
    expect(secondArgs[1].params.query).toEqual({ limit: 100, cursor: 'cursor-2' })

    // Last page has no cursor => no further pages.
    expect(result.current.hasNextPage).toBe(false)

    // flattenGradebook concatenates students/grades across pages, dedups assignments.
    const flat = flattenGradebook(result.current.data?.pages)
    expect(flat.students.map((s: any) => s.id)).toEqual(['s1', 's2'])
    expect(flat.assignments).toHaveLength(1)
  })

  it('is disabled (no fetch) when classroomId is undefined', async () => {
    const { result } = renderHook(() => useGradebook(undefined), {
      wrapper: makeWrapper(makeClient()),
    })

    // enabled:false => never fetches, stays pending/idle.
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.isSuccess).toBe(false)
    expect(call).not.toHaveBeenCalled()
  })
})

describe('flattenGradebook', () => {
  it('returns empty matrices for undefined/empty pages', () => {
    expect(flattenGradebook(undefined)).toEqual({
      students: [],
      assignments: [],
      grades: [],
    })
    expect(flattenGradebook([])).toEqual({
      students: [],
      assignments: [],
      grades: [],
    })
  })
})

describe('useUpsertGrade (optimistic)', () => {
  it('optimistically inserts the new cell into the cache before the request resolves', async () => {
    const client = makeClient()
    const key = qk.classrooms.gradebook(CLASS_ID)
    // Seed the cache with a page that has the student but no grade yet.
    client.setQueryData(key, {
      pages: [PAGE([STUDENT('s1', 'Ann')], [], null)],
      pageParams: [null],
    })

    const d = deferred<any>()
    ;(call as any).mockReturnValueOnce(d.promise)

    const { result } = renderHook(() => useUpsertGrade(CLASS_ID), {
      wrapper: makeWrapper(client),
    })

    // Fire the mutation but DO NOT resolve yet.
    result.current.mutate({ assignmentId: 'a1', studentId: 's1', score: 88 })

    // onMutate runs synchronously-ish; wait until the optimistic patch lands.
    await waitFor(() => {
      const cache = client.getQueryData<any>(key)
      expect(cache.pages[0].grades).toHaveLength(1)
    })
    const optimistic = client.getQueryData<any>(key).pages[0].grades[0]
    expect(optimistic.score).toBe(88)
    expect(optimistic.assignmentId).toBe('a1')
    expect(optimistic.studentId).toBe('s1')

    // POST /grades was issued with the input body.
    const postArgs = (api.POST as any).mock.calls[0]
    expect(postArgs[0]).toBe('/grades')
    expect(postArgs[1].body).toEqual({ assignmentId: 'a1', studentId: 's1', score: 88 })

    // Resolve so the mutation settles cleanly.
    d.resolve(GRADE({ id: 'g-new', score: 88 }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('rolls the cache back to the previous snapshot when the request rejects', async () => {
    const client = makeClient()
    const key = qk.classrooms.gradebook(CLASS_ID)
    const seededPages = [PAGE([STUDENT('s1', 'Ann')], [], null)]
    client.setQueryData(key, { pages: seededPages, pageParams: [null] })

    ;(call as any).mockRejectedValueOnce(new Error('boom'))

    const { result } = renderHook(() => useUpsertGrade(CLASS_ID), {
      wrapper: makeWrapper(client),
    })

    await expect(
      result.current.mutateAsync({ assignmentId: 'a1', studentId: 's1', score: 88 }),
    ).rejects.toThrow('boom')

    await waitFor(() => expect(result.current.isError).toBe(true))

    // Rolled back: the optimistic grade is gone, original (empty) grades restored.
    const cache = client.getQueryData<any>(key)
    expect(cache.pages[0].grades).toEqual([])
  })
})

describe('useUpdateGrade (optimistic)', () => {
  it('optimistically patches an existing grade score before the PATCH resolves', async () => {
    const client = makeClient()
    const key = qk.classrooms.gradebook(CLASS_ID)
    client.setQueryData(key, {
      pages: [PAGE([STUDENT('s1', 'Ann')], [GRADE({ score: 50 })], null)],
      pageParams: [null],
    })

    const d = deferred<any>()
    ;(call as any).mockReturnValueOnce(d.promise)

    const { result } = renderHook(() => useUpdateGrade(CLASS_ID), {
      wrapper: makeWrapper(client),
    })

    result.current.mutate({
      id: 'g1',
      assignmentId: 'a1',
      studentId: 's1',
      score: 95,
      reason: 'CORRECTION',
    })

    await waitFor(() => {
      const cache = client.getQueryData<any>(key)
      expect(cache.pages[0].grades[0].score).toBe(95)
    })

    // PATCH /grades/{id} carried the path id + score + reason.
    const patchArgs = (api.PATCH as any).mock.calls[0]
    expect(patchArgs[0]).toBe('/grades/{id}')
    expect(patchArgs[1].params.path).toEqual({ id: 'g1' })
    expect(patchArgs[1].body).toMatchObject({ score: 95, reason: 'CORRECTION' })

    d.resolve(GRADE({ score: 95 }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('rolls back the existing grade to its prior score when the PATCH rejects', async () => {
    const client = makeClient()
    const key = qk.classrooms.gradebook(CLASS_ID)
    client.setQueryData(key, {
      pages: [PAGE([STUDENT('s1', 'Ann')], [GRADE({ score: 50 })], null)],
      pageParams: [null],
    })

    ;(call as any).mockRejectedValueOnce(new Error('nope'))

    const { result } = renderHook(() => useUpdateGrade(CLASS_ID), {
      wrapper: makeWrapper(client),
    })

    await expect(
      result.current.mutateAsync({
        id: 'g1',
        assignmentId: 'a1',
        studentId: 's1',
        score: 95,
        reason: 'CORRECTION',
      }),
    ).rejects.toThrow('nope')

    await waitFor(() => expect(result.current.isError).toBe(true))

    const cache = client.getQueryData<any>(key)
    expect(cache.pages[0].grades[0].score).toBe(50)
  })
})
