/**
 * Unit tests for the data hooks across four feature slices:
 *   - features/interventions/hooks
 *   - features/lessons/hooks
 *   - features/library/hooks
 *   - features/syllabus/hooks
 *
 * Pattern (A): the API client (`api` + `call`) is mocked per-file so query
 * hooks resolve their canned payload and mutation hooks can be asserted on the
 * exact endpoint path / params / body they POST/PATCH/DELETE. `useJob` is
 * mocked to a no-op so the job-following hooks don't reach the socket/poll
 * layer (no DB / network involved).
 */
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

vi.mock('@/lib/api/client', () => ({
  api: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
  call: vi.fn(),
}))

// The job-following hooks call useJob() which would otherwise reach into the
// JobsSocketProvider context + a polling query. We don't exercise job state
// here (separate spec covers it), so stub it to a stable null.
vi.mock('@/lib/jobs/useJob', () => ({ useJob: vi.fn(() => null) }))

import { api, call } from '@/lib/api/client'

const apiGET = api.GET as unknown as ReturnType<typeof vi.fn>
const apiPOST = api.POST as unknown as ReturnType<typeof vi.fn>
const apiPATCH = api.PATCH as unknown as ReturnType<typeof vi.fn>
const apiDELETE = api.DELETE as unknown as ReturnType<typeof vi.fn>
const mockCall = call as unknown as ReturnType<typeof vi.fn>

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  const Wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
  return { client, Wrapper }
}

beforeEach(() => {
  vi.clearAllMocks()
  // Each api.* mock returns a benign value; `call` is what actually decides
  // the resolved payload, so the api.* return value is irrelevant.
  apiGET.mockReturnValue(Promise.resolve({}))
  apiPOST.mockReturnValue(Promise.resolve({}))
  apiPATCH.mockReturnValue(Promise.resolve({}))
  apiDELETE.mockReturnValue(Promise.resolve({}))
})

// ---------------------------------------------------------------------------
// interventions
// ---------------------------------------------------------------------------
describe('interventions hooks', () => {
  it('useInterventions — success path GETs the classroom interventions', async () => {
    const CANNED = [
      { id: 'i1', status: 'PROPOSED' },
      { id: 'i2', status: 'IN_PROGRESS' },
    ]
    mockCall.mockResolvedValue(CANNED)
    const { useInterventions } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useInterventions('class-1'), { wrapper: Wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(CANNED)
    expect(apiGET).toHaveBeenCalledWith('/classrooms/{id}/interventions', {
      params: { path: { id: 'class-1' } },
    })
  })

  it('useInterventions — disabled when classroomId is undefined', async () => {
    mockCall.mockResolvedValue([])
    const { useInterventions } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useInterventions(undefined), { wrapper: Wrapper })

    // Disabled query: never fetches (idle) and never resolves data.
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.data).toBeUndefined()
    expect(apiGET).not.toHaveBeenCalled()
  })

  it('useCreateIntervention — POSTs to the classroom interventions endpoint', async () => {
    mockCall.mockResolvedValue({ id: 'new', status: 'PROPOSED' })
    const { useCreateIntervention } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useCreateIntervention('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ title: 'Tutoring' })

    expect(mockCall).toHaveBeenCalled()
    expect(apiPOST).toHaveBeenCalledWith('/classrooms/{id}/interventions', {
      params: { path: { id: 'class-1' } },
      body: { title: 'Tutoring' },
    })
  })

  it('useUpdateIntervention — PATCHes /interventions/{id}', async () => {
    mockCall.mockResolvedValue({ id: 'i1', status: 'PROPOSED' })
    const { useUpdateIntervention } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useUpdateIntervention('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ id: 'i1', body: { title: 'Updated' } })

    expect(apiPATCH).toHaveBeenCalledWith('/interventions/{id}', {
      params: { path: { id: 'i1' } },
      body: { title: 'Updated' },
    })
  })

  it('useMoveIntervention — routes status to the lifecycle endpoints', async () => {
    mockCall.mockResolvedValue({ id: 'i1', status: 'IN_PROGRESS' })
    const { useMoveIntervention } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useMoveIntervention('class-1'), { wrapper: Wrapper })

    await result.current.mutateAsync({ id: 'i1', status: 'IN_PROGRESS' })
    expect(apiPOST).toHaveBeenCalledWith('/interventions/{id}/start', {
      params: { path: { id: 'i1' } },
    })

    await result.current.mutateAsync({ id: 'i2', status: 'COMPLETED' })
    expect(apiPOST).toHaveBeenCalledWith('/interventions/{id}/complete', {
      params: { path: { id: 'i2' } },
    })

    await result.current.mutateAsync({ id: 'i3', status: 'CANCELLED' })
    expect(apiPOST).toHaveBeenCalledWith('/interventions/{id}/dismiss', {
      params: { path: { id: 'i3' } },
    })
  })

  it('useMoveIntervention — falls back to PATCH for non-lifecycle status', async () => {
    mockCall.mockResolvedValue({ id: 'i1', status: 'PROPOSED' })
    const { useMoveIntervention } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useMoveIntervention('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ id: 'i1', status: 'PROPOSED' })

    expect(apiPATCH).toHaveBeenCalledWith('/interventions/{id}', {
      params: { path: { id: 'i1' } },
      body: { status: 'PROPOSED' },
    })
  })

  it('useAddInterventionNote — POSTs the note body', async () => {
    mockCall.mockResolvedValue({ id: 'note-1' })
    const { useAddInterventionNote } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useAddInterventionNote('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ id: 'i1', body: 'Met with parents' })

    expect(apiPOST).toHaveBeenCalledWith('/interventions/{id}/notes', {
      params: { path: { id: 'i1' } },
      body: { body: 'Met with parents' },
    })
  })

  it('useDeleteIntervention — DELETEs /interventions/{id}', async () => {
    mockCall.mockResolvedValue(undefined)
    const { useDeleteIntervention } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useDeleteIntervention('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync('i1')

    expect(apiDELETE).toHaveBeenCalledWith('/interventions/{id}', {
      params: { path: { id: 'i1' } },
    })
  })

  it('useRiskScores — success path normalizes the cursor page', async () => {
    // The hook wraps the response in toPage(); call() must resolve a CursorPage.
    mockCall.mockResolvedValue({
      data: [{ id: 'r1', level: 'HIGH' }],
      pageInfo: { nextCursor: null },
    })
    const { useRiskScores } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useRiskScores('class-1', { level: 'HIGH' }), {
      wrapper: Wrapper,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0].items).toEqual([{ id: 'r1', level: 'HIGH' }])
    expect(result.current.data?.pages[0].pageInfo).toEqual({ nextCursor: null, hasMore: false })

    // level filter + limit forwarded into the query.
    const [path, opts] = apiGET.mock.calls[0]
    expect(path).toBe('/classrooms/{id}/risk-scores')
    expect(opts.params.path).toEqual({ id: 'class-1' })
    expect(opts.params.query).toMatchObject({ limit: 100, level: 'HIGH' })
  })

  it('useRiskScores — disabled when classroomId is undefined', async () => {
    mockCall.mockResolvedValue({ data: [], pageInfo: { nextCursor: null } })
    const { useRiskScores } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useRiskScores(undefined), { wrapper: Wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(apiGET).not.toHaveBeenCalled()
  })

  it('useRecomputeRisk — POSTs the recompute endpoint and captures jobId', async () => {
    mockCall.mockResolvedValue({ jobId: 'job-7' })
    const { useRecomputeRisk } = await import('@/features/interventions/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useRecomputeRisk('class-1'), { wrapper: Wrapper })
    result.current.recompute()

    await waitFor(() => expect(result.current.jobId).toBe('job-7'))
    expect(apiPOST).toHaveBeenCalledWith('/classrooms/{id}/risk-scores/recompute', {
      params: { path: { id: 'class-1' } },
    })
  })
})

// ---------------------------------------------------------------------------
// lessons
// ---------------------------------------------------------------------------
describe('lessons hooks', () => {
  it('useLessons — success path GETs /lessons with built query', async () => {
    mockCall.mockResolvedValue({
      items: [{ id: 'l1' }],
      pageInfo: { nextCursor: null, hasMore: false },
    })
    const { useLessons } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(
      () => useLessons({ q: 'fractions', subject: 'math', tags: ['algebra', 'easy'] }),
      { wrapper: Wrapper },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0].items).toEqual([{ id: 'l1' }])

    const [path, opts] = apiGET.mock.calls[0]
    expect(path).toBe('/lessons')
    expect(opts.params.query).toMatchObject({
      q: 'fractions',
      subject: 'math',
      tags: 'algebra,easy',
    })
  })

  it('useLesson — success path GETs /lessons/{id}', async () => {
    mockCall.mockResolvedValue({ id: 'l1', title: 'Photosynthesis' })
    const { useLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useLesson('l1'), { wrapper: Wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ id: 'l1', title: 'Photosynthesis' })
    expect(apiGET).toHaveBeenCalledWith('/lessons/{id}', { params: { path: { id: 'l1' } } })
  })

  it('useLesson — disabled when id is undefined', async () => {
    mockCall.mockResolvedValue({})
    const { useLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useLesson(undefined), { wrapper: Wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(apiGET).not.toHaveBeenCalled()
  })

  it('useGenerateLesson — POSTs /lessons/generate and captures jobId', async () => {
    mockCall.mockResolvedValue({ jobId: 'job-gen' })
    const { useGenerateLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useGenerateLesson(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.enqueueAsync({ topic: 'Volcanoes' })
    })

    await waitFor(() => expect(result.current.jobId).toBe('job-gen'))
    expect(apiPOST).toHaveBeenCalledWith('/lessons/generate', { body: { topic: 'Volcanoes' } })
  })

  it('useUpdateLesson — PATCHes /lessons/{id}', async () => {
    mockCall.mockResolvedValue({ id: 'l1', title: 'Renamed' })
    const { useUpdateLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useUpdateLesson(), { wrapper: Wrapper })
    await result.current.mutateAsync({ id: 'l1', body: { title: 'Renamed' } })

    expect(apiPATCH).toHaveBeenCalledWith('/lessons/{id}', {
      params: { path: { id: 'l1' } },
      body: { title: 'Renamed' },
    })
  })

  it('useDeleteLesson — DELETEs /lessons/{id}', async () => {
    mockCall.mockResolvedValue(undefined)
    const { useDeleteLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useDeleteLesson(), { wrapper: Wrapper })
    await result.current.mutateAsync('l1')

    expect(apiDELETE).toHaveBeenCalledWith('/lessons/{id}', { params: { path: { id: 'l1' } } })
  })

  it('useRefineLesson — POSTs /lessons/{id}/refine and captures jobId', async () => {
    mockCall.mockResolvedValue({ jobId: 'job-refine' })
    const { useRefineLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useRefineLesson('l1'), { wrapper: Wrapper })
    await act(async () => {
      await result.current.refineAsync({ instruction: 'Shorten it' })
    })

    await waitFor(() => expect(result.current.jobId).toBe('job-refine'))
    expect(apiPOST).toHaveBeenCalledWith('/lessons/{id}/refine', {
      params: { path: { id: 'l1' } },
      body: { instruction: 'Shorten it' },
    })
  })

  it('useRefineLesson — throws when id is undefined', async () => {
    mockCall.mockResolvedValue({ jobId: 'never' })
    const { useRefineLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useRefineLesson(undefined), { wrapper: Wrapper })
    await expect(result.current.refineAsync({ instruction: 'x' })).rejects.toThrow(
      /Lesson id is required/,
    )
    expect(apiPOST).not.toHaveBeenCalled()
  })

  it('useExportLesson — POSTs /lessons/{id}/export and captures jobId', async () => {
    mockCall.mockResolvedValue({ jobId: 'job-export' })
    const { useExportLesson } = await import('@/features/lessons/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useExportLesson('l1'), { wrapper: Wrapper })
    result.current.exportAs({ format: 'pdf' })

    await waitFor(() => expect(result.current.jobId).toBe('job-export'))
    expect(apiPOST).toHaveBeenCalledWith('/lessons/{id}/export', {
      params: { path: { id: 'l1' } },
      body: { format: 'pdf' },
    })
  })
})

// ---------------------------------------------------------------------------
// library
// ---------------------------------------------------------------------------
describe('library hooks', () => {
  it('useLibrary — success path GETs /library with built query', async () => {
    mockCall.mockResolvedValue({
      items: [{ id: 'lib1', type: 'LESSON_PLAN' }],
      pageInfo: { nextCursor: null, hasMore: false },
    })
    const { useLibrary } = await import('@/features/library/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(
      () => useLibrary({ q: 'cells', type: 'RESOURCE', favoritesOnly: true, tags: ['bio'] }),
      { wrapper: Wrapper },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0].items).toEqual([{ id: 'lib1', type: 'LESSON_PLAN' }])

    const [path, opts] = apiGET.mock.calls[0]
    expect(path).toBe('/library')
    expect(opts.params.query).toMatchObject({
      q: 'cells',
      type: 'RESOURCE',
      favoritesOnly: true,
      tags: 'bio',
    })
  })

  it('useFavoriteToggle — POSTs /library/favorites when not currently favorited', async () => {
    mockCall.mockResolvedValue({ ok: true })
    const { useFavoriteToggle } = await import('@/features/library/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useFavoriteToggle(), { wrapper: Wrapper })
    await result.current.mutateAsync({ type: 'LESSON_PLAN', itemId: 'x1', current: false })

    expect(apiPOST).toHaveBeenCalledWith('/library/favorites', {
      body: { type: 'LESSON_PLAN', itemId: 'x1' },
    })
    expect(apiDELETE).not.toHaveBeenCalled()
  })

  it('useFavoriteToggle — DELETEs when currently favorited', async () => {
    mockCall.mockResolvedValue({ ok: true })
    const { useFavoriteToggle } = await import('@/features/library/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useFavoriteToggle(), { wrapper: Wrapper })
    await result.current.mutateAsync({ type: 'QUIZ', itemId: 'q9', current: true })

    expect(apiDELETE).toHaveBeenCalledWith('/library/favorite/{type}/{itemId}', {
      params: { path: { type: 'QUIZ', itemId: 'q9' } },
    })
  })
})

// ---------------------------------------------------------------------------
// syllabus
// ---------------------------------------------------------------------------
describe('syllabus hooks', () => {
  it('useClassroomSyllabus — success path GETs /classrooms/{id}/syllabus', async () => {
    const CANNED = { units: [{ id: 'u1', title: 'Unit 1', topics: [] }] }
    mockCall.mockResolvedValue(CANNED)
    const { useClassroomSyllabus } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useClassroomSyllabus('class-1'), { wrapper: Wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(CANNED)
    expect(apiGET).toHaveBeenCalledWith('/classrooms/{id}/syllabus', {
      params: { path: { id: 'class-1' } },
    })
  })

  it('useClassroomSyllabus — disabled when classroomId is undefined', async () => {
    mockCall.mockResolvedValue({ units: [] })
    const { useClassroomSyllabus } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useClassroomSyllabus(undefined), { wrapper: Wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(apiGET).not.toHaveBeenCalled()
  })

  it('useCreateUnit — POSTs /classrooms/{id}/syllabus/units', async () => {
    mockCall.mockResolvedValue({ id: 'u1', title: 'Unit 1' })
    const { useCreateUnit } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useCreateUnit('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ title: 'Unit 1', description: 'Intro' })

    expect(apiPOST).toHaveBeenCalledWith('/classrooms/{id}/syllabus/units', {
      params: { path: { id: 'class-1' } },
      body: { title: 'Unit 1', description: 'Intro' },
    })
  })

  it('useUpdateUnit — PATCHes /syllabus/units/{id}', async () => {
    mockCall.mockResolvedValue({ id: 'u1', title: 'Renamed' })
    const { useUpdateUnit } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useUpdateUnit('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ id: 'u1', body: { title: 'Renamed' } })

    expect(apiPATCH).toHaveBeenCalledWith('/syllabus/units/{id}', {
      params: { path: { id: 'u1' } },
      body: { title: 'Renamed' },
    })
  })

  it('useDeleteUnit — DELETEs /syllabus/units/{id}', async () => {
    mockCall.mockResolvedValue(undefined)
    const { useDeleteUnit } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useDeleteUnit('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync('u1')

    expect(apiDELETE).toHaveBeenCalledWith('/syllabus/units/{id}', {
      params: { path: { id: 'u1' } },
    })
  })

  it('useCreateTopic — POSTs /syllabus/units/{id}/topics', async () => {
    mockCall.mockResolvedValue({ id: 't1', title: 'Topic 1' })
    const { useCreateTopic } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useCreateTopic('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ unitId: 'u1', body: { title: 'Topic 1' } })

    expect(apiPOST).toHaveBeenCalledWith('/syllabus/units/{id}/topics', {
      params: { path: { id: 'u1' } },
      body: { title: 'Topic 1' },
    })
  })

  it('useUpdateTopic — PATCHes /syllabus/topics/{id}', async () => {
    mockCall.mockResolvedValue({ id: 't1', title: 'Renamed' })
    const { useUpdateTopic } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useUpdateTopic('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ id: 't1', body: { description: 'More detail' } })

    expect(apiPATCH).toHaveBeenCalledWith('/syllabus/topics/{id}', {
      params: { path: { id: 't1' } },
      body: { description: 'More detail' },
    })
  })

  it('useDeleteTopic — DELETEs /syllabus/topics/{id}', async () => {
    mockCall.mockResolvedValue(undefined)
    const { useDeleteTopic } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useDeleteTopic('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync('t1')

    expect(apiDELETE).toHaveBeenCalledWith('/syllabus/topics/{id}', {
      params: { path: { id: 't1' } },
    })
  })

  it('useReorderUnits — PATCHes /syllabus/units/reorder with classroomId + unitIds', async () => {
    mockCall.mockResolvedValue(undefined)
    const { useReorderUnits } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useReorderUnits('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync(['u2', 'u1'])

    expect(apiPATCH).toHaveBeenCalledWith('/syllabus/units/reorder', {
      body: { classroomId: 'class-1', unitIds: ['u2', 'u1'] },
    })
  })

  it('useReorderTopics — PATCHes /syllabus/topics/reorder with unitId + topicIds', async () => {
    mockCall.mockResolvedValue(undefined)
    const { useReorderTopics } = await import('@/features/syllabus/hooks')
    const { Wrapper } = makeWrapper()

    const { result } = renderHook(() => useReorderTopics('class-1'), { wrapper: Wrapper })
    await result.current.mutateAsync({ unitId: 'u1', topicIds: ['t2', 't1'] })

    expect(apiPATCH).toHaveBeenCalledWith('/syllabus/topics/reorder', {
      body: { unitId: 'u1', topicIds: ['t2', 't1'] },
    })
  })
})
