/**
 * Unit tests for the data hooks in four feature domains:
 *   - features/classrooms/hooks
 *   - features/students/hooks
 *   - features/calendar/hooks
 *   - features/attendance/hooks
 *
 * Strategy (pattern A): mock the openapi-fetch client (`@/lib/api/client`) so
 * `call()` resolves canned data and `api.{GET,POST,PATCH,PUT,DELETE}` are spies.
 * For every exported QUERY hook we assert a successful fetch returns the canned
 * payload; for every exported MUTATION hook we assert `mutateAsync` triggers the
 * right HTTP method against the right path (and body, where it is load-bearing).
 *
 * No DB, no network — jsdom only.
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

// `useSuggestInterventions` pulls in `useJob`, which reads the jobs socket
// context. Stub the provider hook so it never tries to open a websocket.
vi.mock('@/lib/jobs/JobsSocketProvider', () => ({
  useJobsSocket: () => ({ socket: null, connected: false }),
}))

import { api, call } from '@/lib/api/client'

import {
  useClassrooms,
  useClassroom,
  useClassroomDashboard,
  useCreateClassroom,
  useUpdateClassroom,
  useArchiveClassroom,
  useUnarchiveClassroom,
  useDeleteClassroom,
} from '@/features/classrooms/hooks'

import {
  useStudents,
  useStudent,
  useCreateStudent,
  useBulkCreateStudents,
  useUpdateStudent,
  useDeleteStudent,
  useEnrollStudent,
  useUpdateEnrollment,
  useDropEnrollment,
  useStudentAttendance,
  useStudentNotes,
  useCreateStudentNote,
  useUpdateStudentNote,
  useDeleteStudentNote,
  useStudentCommunication,
  useCreateCommunicationLog,
  useStudentGoals,
  useCreateGoal,
  useUpdateGoal,
  useStudentStandards,
  useSuggestInterventions,
} from '@/features/students/hooks'

import {
  useCalendarEvents,
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useDeleteCalendarEvent,
} from '@/features/calendar/hooks'

import {
  useAttendanceRoster,
  useUpsertAttendance,
  useMonthlyAttendance,
} from '@/features/attendance/hooks'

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

beforeEach(() => {
  vi.clearAllMocks()
  // api.* spies return a thenable-ish placeholder; `call` is what hooks await.
  GET.mockReturnValue(Promise.resolve({ data: undefined, error: undefined, response: {} }))
  POST.mockReturnValue(Promise.resolve({ data: undefined, error: undefined, response: {} }))
  PATCH.mockReturnValue(Promise.resolve({ data: undefined, error: undefined, response: {} }))
  DELETE.mockReturnValue(Promise.resolve({ data: undefined, error: undefined, response: {} }))
})

// ---------------------------------------------------------------------------
// classrooms
// ---------------------------------------------------------------------------
describe('features/classrooms/hooks', () => {
  it('useClassrooms — infinite query returns the normalized page', async () => {
    resolveCall({ data: [{ id: 'c1' }, { id: 'c2' }], pageInfo: { nextCursor: 'next' } })
    const { result } = renderHook(() => useClassrooms({ search: 'math', archived: true, pageSize: 10 }), {
      wrapper: wrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual({
      items: [{ id: 'c1' }, { id: 'c2' }],
      pageInfo: { nextCursor: 'next', hasMore: true },
    })
    expect(pathOf(GET)).toBe('/classrooms')
    expect(optsOf(GET).params.query).toEqual({ q: 'math', archived: true, limit: 10 })
  })

  it('useClassroom — query returns canned classroom & hits /classrooms/{id}', async () => {
    const canned = { id: 'c1', name: 'Algebra' }
    resolveCall(canned)
    const { result } = renderHook(() => useClassroom('c1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/classrooms/{id}')
    expect(optsOf(GET).params.path).toEqual({ id: 'c1' })
  })

  it('useClassroom — disabled when id is undefined', async () => {
    resolveCall({ id: 'never' })
    const { result } = renderHook(() => useClassroom(undefined), { wrapper: wrapper() })
    // enabled:false => stays in idle/pending, never fetches.
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(result.current.isSuccess).toBe(false)
    expect(GET).not.toHaveBeenCalled()
  })

  it('useClassroomDashboard — query hits /classrooms/{id}/dashboard', async () => {
    const canned = { atRisk: 2 }
    resolveCall(canned)
    const { result } = renderHook(() => useClassroomDashboard('c1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/classrooms/{id}/dashboard')
  })

  it('useCreateClassroom — POST /classrooms with body', async () => {
    resolveCall({ id: 'new' })
    const { result } = renderHook(() => useCreateClassroom(), { wrapper: wrapper() })
    const out = await result.current.mutateAsync({ name: 'New class' })
    expect(out).toEqual({ id: 'new' })
    expect(mockCall).toHaveBeenCalled()
    expect(pathOf(POST)).toBe('/classrooms')
    expect(optsOf(POST).body).toEqual({ name: 'New class' })
  })

  it('useUpdateClassroom — PATCH /classrooms/{id} with body', async () => {
    resolveCall({ id: 'c1', name: 'Renamed' })
    const { result } = renderHook(() => useUpdateClassroom(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'c1', body: { name: 'Renamed' } })
    expect(pathOf(PATCH)).toBe('/classrooms/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'c1' })
    expect(optsOf(PATCH).body).toEqual({ name: 'Renamed' })
  })

  it('useArchiveClassroom — POST /classrooms/{id}/archive', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useArchiveClassroom(), { wrapper: wrapper() })
    await result.current.mutateAsync('c1')
    expect(pathOf(POST)).toBe('/classrooms/{id}/archive')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
  })

  it('useUnarchiveClassroom — POST /classrooms/{id}/unarchive', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useUnarchiveClassroom(), { wrapper: wrapper() })
    await result.current.mutateAsync('c1')
    expect(pathOf(POST)).toBe('/classrooms/{id}/unarchive')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
  })

  it('useDeleteClassroom — DELETE /classrooms/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeleteClassroom(), { wrapper: wrapper() })
    await result.current.mutateAsync('c1')
    expect(pathOf(DELETE)).toBe('/classrooms/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'c1' })
  })
})

// ---------------------------------------------------------------------------
// students
// ---------------------------------------------------------------------------
describe('features/students/hooks', () => {
  it('useStudents — infinite query normalizes the page & hits nested path', async () => {
    resolveCall({ data: [{ id: 's1' }], pageInfo: { nextCursor: null } })
    const { result } = renderHook(() => useStudents('c1', { search: 'ada' }), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0]).toEqual({
      items: [{ id: 's1' }],
      pageInfo: { nextCursor: null, hasMore: false },
    })
    expect(pathOf(GET)).toBe('/classrooms/{id}/students')
    expect(optsOf(GET).params.path).toEqual({ id: 'c1' })
    expect(optsOf(GET).params.query).toEqual({ q: 'ada' })
  })

  it('useStudents — disabled when classroomId is empty', async () => {
    resolveCall({ data: [], pageInfo: { nextCursor: null } })
    const { result } = renderHook(() => useStudents(''), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useStudent — GET /students/{id}', async () => {
    const canned = { id: 's1', firstName: 'Ada' }
    resolveCall(canned)
    const { result } = renderHook(() => useStudent('s1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/students/{id}')
    expect(optsOf(GET).params.path).toEqual({ id: 's1' })
  })

  it('useStudent — disabled when id undefined', async () => {
    resolveCall({ id: 'x' })
    const { result } = renderHook(() => useStudent(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useCreateStudent — POST /classrooms/{id}/students', async () => {
    resolveCall({ id: 's-new' })
    const { result } = renderHook(() => useCreateStudent('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ firstName: 'Bob' })
    expect(pathOf(POST)).toBe('/classrooms/{id}/students')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
    expect(optsOf(POST).body).toEqual({ firstName: 'Bob' })
  })

  it('useBulkCreateStudents — POST /classrooms/{id}/students/bulk returns jobId', async () => {
    resolveCall({ jobId: 'job-1' })
    const { result } = renderHook(() => useBulkCreateStudents('c1'), { wrapper: wrapper() })
    const out = await result.current.mutateAsync({ raw: 'a,b\n' })
    expect(out).toEqual({ jobId: 'job-1' })
    expect(pathOf(POST)).toBe('/classrooms/{id}/students/bulk')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
  })

  it('useUpdateStudent — PATCH /students/{id}', async () => {
    resolveCall({ id: 's1' })
    const { result } = renderHook(() => useUpdateStudent(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 's1', body: { lastName: 'L' } })
    expect(pathOf(PATCH)).toBe('/students/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 's1' })
    expect(optsOf(PATCH).body).toEqual({ lastName: 'L' })
  })

  it('useDeleteStudent — DELETE /students/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeleteStudent('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync('s1')
    expect(pathOf(DELETE)).toBe('/students/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 's1' })
  })

  it('useEnrollStudent — POST /classrooms/{id}/enroll with studentId body', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useEnrollStudent('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync('s1')
    expect(pathOf(POST)).toBe('/classrooms/{id}/enroll')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
    expect(optsOf(POST).body).toEqual({ studentId: 's1' })
  })

  it('useUpdateEnrollment — PATCH /classrooms/{id}/enrollments/{enrollmentId}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useUpdateEnrollment('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ enrollmentId: 'e1', status: 'ACTIVE' as never })
    expect(pathOf(PATCH)).toBe('/classrooms/{id}/enrollments/{enrollmentId}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'c1', enrollmentId: 'e1' })
    expect(optsOf(PATCH).body).toEqual({ status: 'ACTIVE' })
  })

  it('useDropEnrollment — DELETE /classrooms/{id}/enrollments/{enrollmentId}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDropEnrollment('c1'), { wrapper: wrapper() })
    await result.current.mutateAsync('e1')
    expect(pathOf(DELETE)).toBe('/classrooms/{id}/enrollments/{enrollmentId}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'c1', enrollmentId: 'e1' })
  })

  it('useStudentAttendance — GET /students/{id}/attendance', async () => {
    const canned = [{ date: '2026-05-01', status: 'PRESENT' }]
    resolveCall(canned)
    const { result } = renderHook(() => useStudentAttendance('s1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/students/{id}/attendance')
  })

  it('useStudentAttendance — disabled when studentId undefined', async () => {
    resolveCall([])
    const { result } = renderHook(() => useStudentAttendance(undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useStudentNotes — GET /students/{id}/notes with classroomId query', async () => {
    const canned = [{ id: 'n1' }]
    resolveCall(canned)
    const { result } = renderHook(() => useStudentNotes('s1', 'c1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/students/{id}/notes')
    expect(optsOf(GET).params.path).toEqual({ id: 's1' })
    expect(optsOf(GET).params.query).toEqual({ classroomId: 'c1' })
  })

  it('useStudentNotes — disabled when classroomId missing', async () => {
    resolveCall([])
    const { result } = renderHook(() => useStudentNotes('s1', undefined), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useCreateStudentNote — POST /student-notes', async () => {
    resolveCall({ id: 'n1' })
    const { result } = renderHook(() => useCreateStudentNote('s1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ body: 'note' })
    expect(pathOf(POST)).toBe('/student-notes')
    expect(optsOf(POST).body).toEqual({ body: 'note' })
  })

  it('useUpdateStudentNote — PATCH /student-notes/{id}', async () => {
    resolveCall({ id: 'n1' })
    const { result } = renderHook(() => useUpdateStudentNote('s1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'n1', body: { body: 'edited' } })
    expect(pathOf(PATCH)).toBe('/student-notes/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'n1' })
    expect(optsOf(PATCH).body).toEqual({ body: 'edited' })
  })

  it('useDeleteStudentNote — DELETE /student-notes/{id}', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useDeleteStudentNote('s1'), { wrapper: wrapper() })
    await result.current.mutateAsync('n1')
    expect(pathOf(DELETE)).toBe('/student-notes/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'n1' })
  })

  it('useStudentCommunication — GET /students/{id}/communication-logs', async () => {
    const canned = [{ id: 'log1' }]
    resolveCall(canned)
    const { result } = renderHook(() => useStudentCommunication('s1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/students/{id}/communication-logs')
  })

  it('useCreateCommunicationLog — POST /communication-logs', async () => {
    resolveCall({ id: 'log1' })
    const { result } = renderHook(() => useCreateCommunicationLog('s1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ summary: 'called home' })
    expect(pathOf(POST)).toBe('/communication-logs')
    expect(optsOf(POST).body).toEqual({ summary: 'called home' })
  })

  it('useStudentGoals — GET /students/{id}/learning-goals', async () => {
    const canned = [{ id: 'g1' }]
    resolveCall(canned)
    const { result } = renderHook(() => useStudentGoals('s1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/students/{id}/learning-goals')
  })

  it('useCreateGoal — POST /students/{id}/learning-goals', async () => {
    resolveCall({ id: 'g1' })
    const { result } = renderHook(() => useCreateGoal('s1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ title: 'Read more' })
    expect(pathOf(POST)).toBe('/students/{id}/learning-goals')
    expect(optsOf(POST).params.path).toEqual({ id: 's1' })
    expect(optsOf(POST).body).toEqual({ title: 'Read more' })
  })

  it('useUpdateGoal — PATCH /learning-goals/{id}', async () => {
    resolveCall({ id: 'g1' })
    const { result } = renderHook(() => useUpdateGoal('s1'), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'g1', body: { progress: 50 } })
    expect(pathOf(PATCH)).toBe('/learning-goals/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'g1' })
    expect(optsOf(PATCH).body).toEqual({ progress: 50 })
  })

  it('useStudentStandards — GET /students/{id}/standards', async () => {
    const canned = [{ code: 'CCSS.1' }]
    resolveCall(canned)
    const { result } = renderHook(() => useStudentStandards('s1'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/students/{id}/standards')
  })

  it('useSuggestInterventions — POST /students/{id}/interventions/suggest & captures jobId', async () => {
    // The mutation resolves { jobId }, then useJob GETs /jobs/{id}. Make `call`
    // route by the path the api spy was last invoked with.
    mockCall.mockImplementation(async () => {
      const lastPost = pathOf(POST, POST.mock.calls.length - 1)
      if (lastPost === '/students/{id}/interventions/suggest') return { jobId: 'job-77' }
      return { id: 'job-77', status: 'completed', progress: 100 }
    })
    const { result } = renderHook(() => useSuggestInterventions(), { wrapper: wrapper() })
    await result.current.suggestAsync('s1')
    expect(pathOf(POST)).toBe('/students/{id}/interventions/suggest')
    expect(optsOf(POST).params.path).toEqual({ id: 's1' })
    await waitFor(() => expect(result.current.jobId).toBe('job-77'))
  })
})

// ---------------------------------------------------------------------------
// calendar
// ---------------------------------------------------------------------------
describe('features/calendar/hooks', () => {
  it('useCalendarEvents — GET /calendar/events with query', async () => {
    const canned = { events: [{ id: 'ev1' }] }
    resolveCall(canned)
    const { result } = renderHook(
      () => useCalendarEvents({ from: '2026-05-01', to: '2026-05-31' }),
      { wrapper: wrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/calendar/events')
    expect(optsOf(GET).params.query).toEqual({ from: '2026-05-01', to: '2026-05-31' })
  })

  it('useCreateCalendarEvent — POST /calendar/events with body', async () => {
    resolveCall({ id: 'ev1' })
    const { result } = renderHook(() => useCreateCalendarEvent(), { wrapper: wrapper() })
    await result.current.mutateAsync({ title: 'Quiz' } as never)
    expect(pathOf(POST)).toBe('/calendar/events')
    expect(optsOf(POST).body).toEqual({ title: 'Quiz' })
  })

  it('useUpdateCalendarEvent — PATCH /calendar/events/{id} with patch body', async () => {
    resolveCall({ id: 'ev1' })
    const { result } = renderHook(() => useUpdateCalendarEvent(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'ev1', patch: { title: 'Renamed' } as never })
    expect(pathOf(PATCH)).toBe('/calendar/events/{id}')
    expect(optsOf(PATCH).params.path).toEqual({ id: 'ev1' })
    expect(optsOf(PATCH).body).toEqual({ title: 'Renamed' })
  })

  it('useDeleteCalendarEvent — DELETE /calendar/events/{id}', async () => {
    resolveCall({ status: 'deleted' })
    const { result } = renderHook(() => useDeleteCalendarEvent(), { wrapper: wrapper() })
    await result.current.mutateAsync({ id: 'ev1' })
    expect(pathOf(DELETE)).toBe('/calendar/events/{id}')
    expect(optsOf(DELETE).params.path).toEqual({ id: 'ev1' })
  })
})

// ---------------------------------------------------------------------------
// attendance
// ---------------------------------------------------------------------------
describe('features/attendance/hooks', () => {
  it('useAttendanceRoster — GET /classrooms/{id}/attendance with date query', async () => {
    const canned = { date: '2026-05-04', roster: [{ studentId: 's1', status: 'PRESENT', note: null }] }
    resolveCall(canned)
    const { result } = renderHook(() => useAttendanceRoster('c1', '2026-05-04'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(canned)
    expect(pathOf(GET)).toBe('/classrooms/{id}/attendance')
    expect(optsOf(GET).params.path).toEqual({ id: 'c1' })
    expect(optsOf(GET).params.query).toEqual({ date: '2026-05-04' })
  })

  it('useAttendanceRoster — disabled when classroomId undefined', async () => {
    resolveCall({ roster: [] })
    const { result } = renderHook(() => useAttendanceRoster(undefined, '2026-05-04'), {
      wrapper: wrapper(),
    })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })

  it('useUpsertAttendance — POST /classrooms/{id}/attendance with date+entries body', async () => {
    resolveCall({ ok: true })
    const { result } = renderHook(() => useUpsertAttendance('c1'), { wrapper: wrapper() })
    const entries = [{ studentId: 's1', status: 'PRESENT' as never, note: null }]
    await result.current.mutateAsync({ date: '2026-05-04', entries })
    expect(pathOf(POST)).toBe('/classrooms/{id}/attendance')
    expect(optsOf(POST).params.path).toEqual({ id: 'c1' })
    expect(optsOf(POST).body).toEqual({ date: '2026-05-04', entries })
  })

  it('useMonthlyAttendance — fans out roster GETs and aggregates present-rate', async () => {
    // Every roster GET returns the same 2-student roster: 1 present, 1 absent.
    resolveCall({
      date: 'x',
      roster: [
        { studentId: 's1', status: 'PRESENT', note: null },
        { studentId: 's2', status: 'ABSENT', note: null },
      ],
    })
    const { result } = renderHook(() => useMonthlyAttendance('c1', '2026-05'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const data = result.current.data!
    const days = Object.keys(data)
    // May 2026 has 21 weekdays (Mon–Fri); each is keyed by ISO date.
    expect(days.length).toBe(21)
    const sample = data[days[0]!]!
    expect(sample.present).toBe(1)
    expect(sample.total).toBe(2)
    expect(sample.rate).toBe(0.5)
    // One GET per weekday, all against the roster endpoint.
    expect(GET).toHaveBeenCalledTimes(21)
    expect(pathOf(GET)).toBe('/classrooms/{id}/attendance')
  })

  it('useMonthlyAttendance — disabled when month is empty', async () => {
    resolveCall({ roster: [] })
    const { result } = renderHook(() => useMonthlyAttendance('c1', ''), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(GET).not.toHaveBeenCalled()
  })
})
