/**
 * Unit tests for the data hooks across nine feature domains:
 *   - features/presentations/hooks
 *   - features/quizzes/hooks
 *   - features/resources/hooks
 *   - features/scribe/hooks
 *   - features/users/hooks
 *   - features/assignments/hooks
 *   - features/notifications/hooks
 *   - features/files/hooks
 *   - features/community/hooks
 *
 * Strategy (pattern A): mock the openapi-fetch client (`@/lib/api/client`) so
 * `call()` resolves canned data and `api.{GET,POST,PATCH,PUT,DELETE}` are spies.
 * For every exported QUERY hook we assert a successful fetch returns the canned
 * payload (and the right method/path/query is invoked); for every exported
 * MUTATION hook we assert it triggers the right HTTP method against the right
 * path (+body where load-bearing). Job-backed mutations expose an `enqueue`/
 * `exportAs`/`scan` callback (fire-and-forget `mutate`), so we trigger that and
 * await the captured `jobId`.
 *
 * No DB, no network — jsdom only. Breadth over depth: every exported hook is
 * touched at least once.
 */
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

vi.mock('@/lib/api/client', () => ({
  api: {
    GET: vi.fn(),
    POST: vi.fn(),
    PATCH: vi.fn(),
    PUT: vi.fn(),
    DELETE: vi.fn(),
  },
  call: vi.fn(),
}))

// Job-backed mutation hooks pull in `useJob`, which reads the jobs socket
// context. Stub the provider hook so it never tries to open a websocket.
vi.mock('@/lib/jobs/JobsSocketProvider', () => ({
  useJobsSocket: () => ({ socket: null, connected: false }),
}))

import { api, call } from '@/lib/api/client'

import {
  usePresentations,
  usePresentation,
  useGeneratePresentation,
  useUpdatePresentation,
  useDeletePresentation,
  useExportPresentation,
} from '@/features/presentations/hooks'

import {
  useQuizzes,
  useQuiz,
  useGenerateQuiz,
  useUpdateQuiz,
  useDeleteQuiz,
  useScanQuiz,
} from '@/features/quizzes/hooks'

import {
  useResources,
  useResource,
  useGenerateResource,
  useUpdateResource,
  useDeleteResource,
  useExportResource,
} from '@/features/resources/hooks'

import {
  useScribeSessions,
  useScribeSession,
  useCreateScribeSession,
  useCreateConsents,
  useCreateBookmark,
  useEndScribeSession,
  useSessionSummaries,
  useSessionAudioUrl,
} from '@/features/scribe/hooks'

import {
  useMe,
  useProfile,
  useUpdateProfile,
  useCompleteOnboarding,
  usePreferences,
  useUpdatePreferences,
  useIntegrations,
} from '@/features/users/hooks'

import {
  useAssignments,
  useAssignment,
  useCreateAssignment,
  useUpdateAssignment,
  useDeleteAssignment,
  useSetAssignmentPublished,
  useGenerateAssignment,
} from '@/features/assignments/hooks'

import {
  useNotifications,
  useUnreadNotificationsCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/features/notifications/hooks'

import { useRequestUploadUrl } from '@/features/files/hooks'

import { useCommunityPosts } from '@/features/community/hooks'

const mockCall = call as unknown as ReturnType<typeof vi.fn>
const GET = api.GET as unknown as ReturnType<typeof vi.fn>
const POST = api.POST as unknown as ReturnType<typeof vi.fn>
const PATCH = api.PATCH as unknown as ReturnType<typeof vi.fn>
const DELETE = api.DELETE as unknown as ReturnType<typeof vi.fn>

function wrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

/** Most query/mutation handles just need `call` to resolve a sentinel value. */
function resolveCall(value: unknown) {
  mockCall.mockResolvedValue(value)
}

/** Assert the first arg of an api.* spy call is the expected path string. */
function pathOf(spy: ReturnType<typeof vi.fn>, callIndex = 0): string {
  return spy.mock.calls[callIndex]?.[0] as string
}

/** Second arg holds `{ params, body }`. */
function optsOf(spy: ReturnType<typeof vi.fn>, callIndex = 0): any {
  return spy.mock.calls[callIndex]?.[1]
}

/**
 * Job mutations resolve `{ jobId }` then `useJob` GETs `/jobs/{id}`. Route by
 * the path the api spy was last invoked with so both calls return sane data.
 */
function routeJobCall(enqueuePath: string, jobId = 'job-1') {
  mockCall.mockImplementation(async () => {
    const lastPost = pathOf(POST, POST.mock.calls.length - 1)
    if (lastPost === enqueuePath) return { jobId }
    return { id: jobId, status: 'completed', progress: 100 }
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  // api.* spies return a thenable-ish placeholder; `call` is what most hooks
  // await. Scribe's summaries/audio-url hooks read `response` directly, so we
  // default to an ok 200 response and override per-test where needed.
  const okResponse = { data: undefined, error: undefined, response: { status: 200, ok: true } }
  GET.mockReturnValue(Promise.resolve(okResponse))
  POST.mockReturnValue(Promise.resolve(okResponse))
  PATCH.mockReturnValue(Promise.resolve(okResponse))
  DELETE.mockReturnValue(Promise.resolve(okResponse))
})

// ---------------------------------------------------------------------------
// presentations
// ---------------------------------------------------------------------------
describe('features/presentations/hooks', () => {
  it('usePresentations — infinite query returns the page & forwards filters', async () => {
    const page = { items: [{ id: 'p1' }], pageInfo: { nextCursor: 'n1' } }
    resolveCall(page)
    const { result } = renderHook(
      () => usePresentations({ q: 'math', subject: 'Algebra', gradeLevel: '7', tags: ['a', 'b'] }),
      { wrapper: wrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual(page)
    expect(pathOf(GET)).toBe('/presentations')
    expect(optsOf(GET).params.query).toEqual({
      q: 'math',
      subject: 'Algebra',
      gradeLevel: '7',
      tags: 'a,b',
    })
  })

  it('usePresentation — GET /presentations/{id}', async () => {
    const canned = { id: 'p1', title: 'Cells' }
    resolveCall(canned)
    const { result } = renderHook(() => usePresentation('p1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/presentations/{id}')
    expect(optsOf(GET).params.path).toEqual({ id: 'p1' })
  })

  it('usePresentation — disabled when id undefined', async () => {
    resolveCall({ id: 'x' })
    const { result } = renderHook(() => usePresentation(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useGeneratePresentation — POST /presentations/generate & captures jobId', async () => {
    routeJobCall('/presentations/generate', 'gen-p')
    const { result } = renderHook(() => useGeneratePresentation(), { wrapper: wrapper() })
    result.current.enqueue({ topic: 'Photosynthesis' })
    await waitFor(() => expect(pathOf(POST)).toBe('/presentations/generate'))
    expect(optsOf(POST).body).toEqual({ topic: 'Photosynthesis' })
    await waitFor(() => expect(result.current.jobId).toBe('gen-p'))
  })

  it('useUpdatePresentation — PATCH /presentations/{id}', async () => {
    resolveCall({ id: 'p1', title: 'Renamed' })
    const { result } = renderHook(() => useUpdatePresentation(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'p1', body: { title: 'Renamed' } })
    expect(pathOf(PATCH)).toBe('/presentations/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'p1' })
    expect(optsOf(PATCH).body).toEqual({ title: 'Renamed' })
  })

  it('useDeletePresentation — DELETE /presentations/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeletePresentation(), { wrapper: wrapper() })
    await result.current.mutateAsync('p1')
    expect(pathOf(DELETE)).toBe('/presentations/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'p1' })
  })

  it('useExportPresentation — POST /presentations/{id}/export & captures jobId', async () => {
    routeJobCall('/presentations/{id}/export', 'exp-p')
    const { result } = renderHook(() => useExportPresentation('p1'), { wrapper: wrapper() })
    result.current.exportAs({ format: 'pptx' })
    await waitFor(() => expect(pathOf(POST)).toBe('/presentations/{id}/export'))
    expect(optsOf(POST).params.path).toEqual({ id: 'p1' })
    expect(optsOf(POST).body).toEqual({ format: 'pptx' })
    await waitFor(() => expect(result.current.jobId).toBe('exp-p'))
  })

  it('useExportPresentation — never enqueues a job when id is undefined', async () => {
    // mutationFn throws synchronously for a missing id; the fire-and-forget
    // `exportAs` (mutate) swallows the rejection, so no POST fires and no
    // jobId is captured.
    resolveCall({ jobId: 'never' })
    const { result } = renderHook(() => useExportPresentation(undefined), { wrapper: wrapper() })
    result.current.exportAs({ format: 'pdf' })
    await waitFor(() => expect(result.current.isPending).toBe(false))
    expect(POST).not.toHaveBeenCalled()
    expect(result.current.jobId).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// quizzes
// ---------------------------------------------------------------------------
describe('features/quizzes/hooks', () => {
  it('useQuizzes — infinite query returns the page & forwards filters', async () => {
    const page = { items: [{ id: 'q1' }], pageInfo: { nextCursor: null } }
    resolveCall(page)
    const { result } = renderHook(() => useQuizzes({ q: 'fractions', tags: ['x'] }), {
      wrapper: wrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual(page)
    expect(pathOf(GET)).toBe('/quizzes')
    expect(optsOf(GET).params.query).toEqual({ q: 'fractions', tags: 'x' })
  })

  it('useQuiz — GET /quizzes/{id}', async () => {
    const canned = { id: 'q1' }
    resolveCall(canned)
    const { result } = renderHook(() => useQuiz('q1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/quizzes/{id}')
  })

  it('useQuiz — disabled when id undefined', async () => {
    resolveCall({ id: 'x' })
    const { result } = renderHook(() => useQuiz(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useGenerateQuiz — POST /quizzes/generate & captures jobId', async () => {
    routeJobCall('/quizzes/generate', 'gen-q')
    const { result } = renderHook(() => useGenerateQuiz(), { wrapper: wrapper() })
    result.current.enqueue({ topic: 'Decimals' })
    await waitFor(() => expect(pathOf(POST)).toBe('/quizzes/generate'))
    expect(optsOf(POST).body).toEqual({ topic: 'Decimals' })
    await waitFor(() => expect(result.current.jobId).toBe('gen-q'))
  })

  it('useUpdateQuiz — PATCH /quizzes/{id}', async () => {
    resolveCall({ id: 'q1' })
    const { result } = renderHook(() => useUpdateQuiz(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'q1', body: { title: 'T' } })
    expect(pathOf(PATCH)).toBe('/quizzes/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'q1' })
    expect(optsOf(PATCH).body).toEqual({ title: 'T' })
  })

  it('useDeleteQuiz — DELETE /quizzes/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeleteQuiz(), { wrapper: wrapper() })
    await result.current.mutateAsync('q1')
    expect(pathOf(DELETE)).toBe('/quizzes/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'q1' })
  })

  it('useScanQuiz — POST /quizzes/{id}/scan & captures jobId', async () => {
    routeJobCall('/quizzes/{id}/scan', 'scan-q')
    const { result } = renderHook(() => useScanQuiz('q1'), { wrapper: wrapper() })
    result.current.scan({ fileId: 'f1', studentId: 's1' })
    await waitFor(() => expect(pathOf(POST)).toBe('/quizzes/{id}/scan'))
    expect(optsOf(POST).params.path).toEqual({ id: 'q1' })
    expect(optsOf(POST).body).toEqual({ fileId: 'f1', studentId: 's1' })
    await waitFor(() => expect(result.current.jobId).toBe('scan-q'))
  })
})

// ---------------------------------------------------------------------------
// resources
// ---------------------------------------------------------------------------
describe('features/resources/hooks', () => {
  it('useResources — infinite query returns the page & forwards kind+filters', async () => {
    const page = { items: [{ id: 'r1' }], pageInfo: { nextCursor: 'r-next' } }
    resolveCall(page)
    const { result } = renderHook(
      () => useResources({ q: 'verbs', kind: 'WORKSHEET', tags: ['t1'] }),
      { wrapper: wrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual(page)
    expect(pathOf(GET)).toBe('/resources')
    expect(optsOf(GET).params.query).toEqual({ q: 'verbs', kind: 'WORKSHEET', tags: 't1' })
  })

  it('useResource — GET /resources/{id}', async () => {
    const canned = { id: 'r1' }
    resolveCall(canned)
    const { result } = renderHook(() => useResource('r1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/resources/{id}')
  })

  it('useResource — disabled when id undefined', async () => {
    resolveCall({ id: 'x' })
    const { result } = renderHook(() => useResource(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useGenerateResource — POST /resources/generate & captures jobId', async () => {
    routeJobCall('/resources/generate', 'gen-r')
    const { result } = renderHook(() => useGenerateResource(), { wrapper: wrapper() })
    result.current.enqueue({ kind: 'WORKSHEET' })
    await waitFor(() => expect(pathOf(POST)).toBe('/resources/generate'))
    expect(optsOf(POST).body).toEqual({ kind: 'WORKSHEET' })
    await waitFor(() => expect(result.current.jobId).toBe('gen-r'))
  })

  it('useUpdateResource — PATCH /resources/{id}', async () => {
    resolveCall({ id: 'r1' })
    const { result } = renderHook(() => useUpdateResource(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'r1', body: { title: 'T' } })
    expect(pathOf(PATCH)).toBe('/resources/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'r1' })
    expect(optsOf(PATCH).body).toEqual({ title: 'T' })
  })

  it('useDeleteResource — DELETE /resources/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeleteResource(), { wrapper: wrapper() })
    await result.current.mutateAsync('r1')
    expect(pathOf(DELETE)).toBe('/resources/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'r1' })
  })

  it('useExportResource — POST /resources/{id}/export & captures jobId', async () => {
    routeJobCall('/resources/{id}/export', 'exp-r')
    const { result } = renderHook(() => useExportResource('r1'), { wrapper: wrapper() })
    result.current.exportAs({ format: 'pdf' })
    await waitFor(() => expect(pathOf(POST)).toBe('/resources/{id}/export'))
    expect(optsOf(POST).params.path).toEqual({ id: 'r1' })
    expect(optsOf(POST).body).toEqual({ format: 'pdf' })
    await waitFor(() => expect(result.current.jobId).toBe('exp-r'))
  })
})

// ---------------------------------------------------------------------------
// scribe
// ---------------------------------------------------------------------------
describe('features/scribe/hooks', () => {
  it('useScribeSessions — infinite query returns the page (nextCursor)', async () => {
    const page = { items: [{ id: 'sess1' }], nextCursor: 'cur2' }
    resolveCall(page)
    const { result } = renderHook(() => useScribeSessions({ status: 'ENDED' }), {
      wrapper: wrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual(page)
    expect(pathOf(GET)).toBe('/scribe/sessions')
    expect(optsOf(GET).params.query).toEqual({ status: 'ENDED' })
  })

  it('useScribeSession — GET /scribe/sessions/{id}', async () => {
    const canned = { id: 'sess1' }
    resolveCall(canned)
    const { result } = renderHook(() => useScribeSession('sess1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/scribe/sessions/{id}')
    expect(optsOf(GET).params.path).toEqual({ id: 'sess1' })
  })

  it('useScribeSession — disabled when id undefined', async () => {
    resolveCall({ id: 'x' })
    const { result } = renderHook(() => useScribeSession(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useCreateScribeSession — POST /scribe/sessions with consent body', async () => {
    resolveCall({ id: 'sess1', uploadUrl: 'u' })
    const { result } = renderHook(() => useCreateScribeSession(), { wrapper: wrapper() })
    await result.current.mutateAsync({ consentVersion: 'v1', classroomId: 'c1' })
    expect(pathOf(POST)).toBe('/scribe/sessions')
    expect(optsOf(POST).body).toEqual({ consentVersion: 'v1', classroomId: 'c1' })
  })

  it('useCreateConsents — POST /scribe/sessions/{id}/consents', async () => {
    resolveCall([{ id: 'consent1' }])
    const { result } = renderHook(() => useCreateConsents(), { wrapper: wrapper() })
    const body = {
      teacherConsent: true as const,
      ipAddress: '1.2.3.4',
      userAgent: 'jsdom',
      studentIds: ['s1'],
    }
    await result.current.mutateAsync({ id: 'sess1', body })
    expect(pathOf(POST)).toBe('/scribe/sessions/{id}/consents')
    expect(optsOf(POST).params.path).toEqual({ id: 'sess1' })
    expect(optsOf(POST).body).toEqual(body)
  })

  it('useCreateBookmark — POST /scribe/sessions/{id}/bookmarks with atSeconds+note', async () => {
    resolveCall({ id: 'bm1' })
    const { result } = renderHook(() => useCreateBookmark(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'sess1', atSeconds: 42, note: 'key point' })
    expect(pathOf(POST)).toBe('/scribe/sessions/{id}/bookmarks')
    expect(optsOf(POST).params.path).toEqual({ id: 'sess1' })
    expect(optsOf(POST).body).toEqual({ atSeconds: 42, note: 'key point' })
  })

  it('useCreateBookmark — omits note when not provided', async () => {
    resolveCall({ id: 'bm2' })
    const { result } = renderHook(() => useCreateBookmark(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'sess1', atSeconds: 10 })
    expect(optsOf(POST).body).toEqual({ atSeconds: 10 })
  })

  it('useEndScribeSession — POST /scribe/sessions/{id}/end', async () => {
    resolveCall({ status: 'ENDED' })
    const { result } = renderHook(() => useEndScribeSession(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'sess1' })
    expect(pathOf(POST)).toBe('/scribe/sessions/{id}/end')
    expect(optsOf(POST).params.path).toEqual({ id: 'sess1' })
  })

  it('useSessionSummaries — returns data on 200 (calls api.GET directly)', async () => {
    const summaries = { teacher: 'recap', student: 'recap' }
    GET.mockReturnValue(
      Promise.resolve({ data: summaries, error: undefined, response: { status: 200, ok: true } }),
    )
    const { result } = renderHook(() => useSessionSummaries('sess1', true), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(summaries)
    expect(pathOf(GET)).toBe('/scribe/sessions/{id}/summaries')
    expect(optsOf(GET).params.path).toEqual({ id: 'sess1' })
  })

  it('useSessionSummaries — maps 404 to null (not an error)', async () => {
    GET.mockReturnValue(
      Promise.resolve({ data: undefined, error: undefined, response: { status: 404, ok: false } }),
    )
    const { result } = renderHook(() => useSessionSummaries('sess1', true), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBeNull()
  })

  it('useSessionSummaries — disabled when enabled flag is false', async () => {
    const { result } = renderHook(() => useSessionSummaries('sess1', false), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useSessionAudioUrl — returns signed url on 200', async () => {
    const audio = { url: 'https://r2/audio.webm', expiresAt: 'soon' }
    GET.mockReturnValue(
      Promise.resolve({ data: audio, error: undefined, response: { status: 200, ok: true } }),
    )
    const { result } = renderHook(() => useSessionAudioUrl('sess1', true), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(audio)
    expect(pathOf(GET)).toBe('/scribe/sessions/{id}/audio-url')
  })

  it('useSessionAudioUrl — disabled when enabled flag is false', async () => {
    const { result } = renderHook(() => useSessionAudioUrl('sess1', false), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// users
// ---------------------------------------------------------------------------
describe('features/users/hooks', () => {
  it('useMe — GET /users/me', async () => {
    const canned = { user: { id: 'u1', email: 'a@b.c' } }
    resolveCall(canned)
    const { result } = renderHook(() => useMe(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/users/me')
  })

  it('useProfile — GET /users/me/profile', async () => {
    const canned = { displayName: 'Ada' }
    resolveCall(canned)
    const { result } = renderHook(() => useProfile(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/users/me/profile')
  })

  it('useUpdateProfile — PATCH /users/me/profile with patch body', async () => {
    resolveCall({ displayName: 'Grace' })
    const { result } = renderHook(() => useUpdateProfile(), { wrapper: wrapper() })
    await result.current.mutateAsync({ displayName: 'Grace' })
    expect(pathOf(PATCH)).toBe('/users/me/profile')
    expect(optsOf(PATCH).body).toEqual({ displayName: 'Grace' })
  })

  it('useCompleteOnboarding — PATCH /users/me/profile/complete-onboarding', async () => {
    resolveCall({ onboardingComplete: true })
    const { result } = renderHook(() => useCompleteOnboarding(), { wrapper: wrapper() })
    const out = await result.current.mutateAsync()
    expect(out).toEqual({ onboardingComplete: true })
    expect(pathOf(PATCH)).toBe('/users/me/profile/complete-onboarding')
  })

  it('usePreferences — GET /users/me/preferences', async () => {
    const canned = { locale: 'uz' }
    resolveCall(canned)
    const { result } = renderHook(() => usePreferences(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/users/me/preferences')
  })

  it('useUpdatePreferences — PATCH /users/me/preferences with patch body', async () => {
    resolveCall({ locale: 'ru' })
    const { result } = renderHook(() => useUpdatePreferences(), { wrapper: wrapper() })
    await result.current.mutateAsync({ locale: 'ru' })
    expect(pathOf(PATCH)).toBe('/users/me/preferences')
    expect(optsOf(PATCH).body).toEqual({ locale: 'ru' })
  })

  it('useIntegrations — GET /users/me/integrations', async () => {
    const canned = { integrations: [{ provider: 'google' }] }
    resolveCall(canned)
    const { result } = renderHook(() => useIntegrations(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/users/me/integrations')
  })
})

// ---------------------------------------------------------------------------
// assignments
// ---------------------------------------------------------------------------
describe('features/assignments/hooks', () => {
  it('useAssignments — infinite query normalizes the page & hits nested path', async () => {
    resolveCall({ data: [{ id: 'a1' }], pageInfo: { nextCursor: 'a-next' } })
    const { result } = renderHook(
      () => useAssignments('c1', { type: 'HOMEWORK', since: '2026-05-01' }),
      { wrapper: wrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual({
      items: [{ id: 'a1' }],
      pageInfo: { nextCursor: 'a-next', hasMore: true },
    })
    expect(pathOf(GET)).toBe('/classrooms/{id}/assignments')
    expect(optsOf(GET).params.path).toEqual({ id: 'c1' })
    expect(optsOf(GET).params.query).toEqual({ type: 'HOMEWORK', since: '2026-05-01' })
  })

  it('useAssignments — disabled when classroomId undefined', async () => {
    resolveCall({ data: [], pageInfo: { nextCursor: null } })
    const { result } = renderHook(() => useAssignments(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useAssignment — GET /assignments/{id}', async () => {
    const canned = { id: 'a1', title: 'Essay' }
    resolveCall(canned)
    const { result } = renderHook(() => useAssignment('a1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/assignments/{id}')
  })

  it('useAssignment — disabled when id undefined', async () => {
    resolveCall({ id: 'x' })
    const { result } = renderHook(() => useAssignment(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useCreateAssignment — POST /classrooms/{id}/assignments', async () => {
    resolveCall({ id: 'a-new' })
    const { result } = renderHook(() => useCreateAssignment('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ title: 'Quiz 1' })
    expect(pathOf(POST)).toBe('/classrooms/{id}/assignments')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
    expect(optsOf(POST).body).toEqual({ title: 'Quiz 1' })
  })

  it('useUpdateAssignment — PATCH /assignments/{id}', async () => {
    resolveCall({ id: 'a1', title: 'Renamed' })
    const { result } = renderHook(() => useUpdateAssignment('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'a1', body: { title: 'Renamed' } })
    expect(pathOf(PATCH)).toBe('/assignments/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'a1' })
    expect(optsOf(PATCH).body).toEqual({ title: 'Renamed' })
  })

  it('useDeleteAssignment — DELETE /assignments/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeleteAssignment('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync('a1')
    expect(pathOf(DELETE)).toBe('/assignments/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'a1' })
  })

  it('useSetAssignmentPublished — POST /assignments/{id}/publish when publishing', async () => {
    resolveCall({ id: 'a1', published: true })
    const { result } = renderHook(() => useSetAssignmentPublished('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'a1', published: true })
    expect(pathOf(POST)).toBe('/assignments/{id}/publish')
    expect(optsOf(POST).params.path).toEqual({ id: 'a1' })
  })

  it('useSetAssignmentPublished — POST /assignments/{id}/unpublish when unpublishing', async () => {
    resolveCall({ id: 'a1', published: false })
    const { result } = renderHook(() => useSetAssignmentPublished('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'a1', published: false })
    expect(pathOf(POST)).toBe('/assignments/{id}/unpublish')
    expect(optsOf(POST).params.path).toEqual({ id: 'a1' })
  })

  it('useGenerateAssignment — POST /classrooms/{id}/assignments/generate & captures jobId', async () => {
    routeJobCall('/classrooms/{id}/assignments/generate', 'gen-a')
    const { result } = renderHook(() => useGenerateAssignment('c1'), { wrapper: wrapper() })
    result.current.enqueue({ topic: 'Verbs' })
    await waitFor(() => expect(pathOf(POST)).toBe('/classrooms/{id}/assignments/generate'))
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
    expect(optsOf(POST).body).toEqual({ topic: 'Verbs' })
    await waitFor(() => expect(result.current.jobId).toBe('gen-a'))
  })
})

// ---------------------------------------------------------------------------
// notifications
// ---------------------------------------------------------------------------
describe('features/notifications/hooks', () => {
  it('useNotifications — GET /notifications with unreadOnly+limit query', async () => {
    const canned = { items: [{ id: 'n1', read: false }] }
    resolveCall(canned)
    const { result } = renderHook(() => useNotifications({ unreadOnly: true, limit: 5 }), {
      wrapper: wrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/notifications')
    expect(optsOf(GET).params.query).toEqual({ unreadOnly: true, limit: 5 })
  })

  it('useNotifications — empty query object when no params', async () => {
    resolveCall({ items: [] })
    const { result } = renderHook(() => useNotifications(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(optsOf(GET).params.query).toEqual({})
  })

  it('useUnreadNotificationsCount — GET /notifications/unread-count', async () => {
    resolveCall({ count: 3 })
    const { result } = renderHook(() => useUnreadNotificationsCount(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ count: 3 })
    expect(pathOf(GET)).toBe('/notifications/unread-count')
  })

  it('useMarkNotificationRead — PATCH /notifications/{id}/read', async () => {
    resolveCall({ id: 'n1', read: true })
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'n1' })
    expect(pathOf(PATCH)).toBe('/notifications/{id}/read')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'n1' })
  })

  it('useMarkAllNotificationsRead — POST /notifications/read-all', async () => {
    resolveCall({ updated: 7 })
    const { result } = renderHook(() => useMarkAllNotificationsRead(), { wrapper: wrapper() })
    const out = await result.current.mutateAsync()
    expect(out).toEqual({ updated: 7 })
    expect(pathOf(POST)).toBe('/notifications/read-all')
  })
})

// ---------------------------------------------------------------------------
// files
// ---------------------------------------------------------------------------
describe('features/files/hooks', () => {
  it('useRequestUploadUrl — POST /files/uploads with body', async () => {
    resolveCall({ fileId: 'f1', url: 'https://r2/put', fields: {} })
    const { result } = renderHook(() => useRequestUploadUrl(), { wrapper: wrapper() })
    const body = { filename: 'scan.jpg', contentType: 'image/jpeg', size: 1234 }
    const out = await result.current.mutateAsync(body)
    expect(out).toEqual({ fileId: 'f1', url: 'https://r2/put', fields: {} })
    expect(pathOf(POST)).toBe('/files/uploads')
    expect(optsOf(POST).body).toEqual(body)
  })
})

// ---------------------------------------------------------------------------
// community
// ---------------------------------------------------------------------------
describe('features/community/hooks', () => {
  it('useCommunityPosts — infinite query returns the page & forwards params', async () => {
    const page = { items: [{ id: 'post1' }], pageInfo: { nextCursor: 'p-next' } }
    resolveCall(page)
    const { result } = renderHook(() => useCommunityPosts({ topic: 'general' }), {
      wrapper: wrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual(page)
    expect(pathOf(GET)).toBe('/community/posts')
    expect(optsOf(GET).params.query).toEqual({ topic: 'general' })
  })
})
