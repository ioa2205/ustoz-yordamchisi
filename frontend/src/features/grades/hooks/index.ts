'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import type {
  Grade,
  GradebookResponse,
  GradeCategory,
  GradeUpdateReason,
  UpsertGradeInput,
} from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

type GradebookCache = { pages: GradebookResponse[]; pageParams: unknown[] }

/**
 * Gradebook matrix. The backend paginates by student (max limit 100), so we use
 * an infinite query and auto-load every page in the grid. Assignments are the
 * same on every page; students/grades concatenate.
 */
export function useGradebook(classroomId: string | undefined) {
  return useInfiniteQuery({
    queryKey: classroomId
      ? qk.classrooms.gradebook(classroomId)
      : qk.classrooms.gradebook('__noop__'),
    enabled: Boolean(classroomId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<GradebookResponse> => {
      const query: Record<string, unknown> = { limit: 100 }
      if (pageParam) query.cursor = pageParam
      return call(
        api.GET('/classrooms/{id}/gradebook', {
          params: { path: { id: classroomId! }, query },
        }),
      )
    },
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  })
}

/** Flatten the paged gradebook into a single matrix. */
export function flattenGradebook(pages: GradebookResponse[] | undefined): {
  students: GradebookResponse['students']
  assignments: GradebookResponse['assignments']
  grades: Grade[]
} {
  if (!pages?.length) return { students: [], assignments: [], grades: [] }
  return {
    assignments: pages[0]?.assignments ?? [],
    students: pages.flatMap((p) => p.students),
    grades: pages.flatMap((p) => p.grades),
  }
}

/** Patch a single grade into every gradebook page. Returns the previous cache for rollback. */
function patchGradebook(
  qc: QueryClient,
  classroomId: string,
  grade: Pick<Grade, 'assignmentId' | 'studentId' | 'score'> & {
    feedback?: string | null | undefined
  },
): GradebookCache | undefined {
  const key = qk.classrooms.gradebook(classroomId)
  const prev = qc.getQueryData<GradebookCache>(key)
  if (!prev) return undefined
  const match = (g: Grade) =>
    g.assignmentId === grade.assignmentId && g.studentId === grade.studentId
  qc.setQueryData<GradebookCache>(key, {
    ...prev,
    pages: prev.pages.map((page) => {
      const has = page.grades.some(match)
      const onPage = page.students.some((s) => s.id === grade.studentId)
      if (!has && !onPage) return page
      const grades = has
        ? page.grades.map((g) =>
            match(g)
              ? { ...g, score: grade.score, feedback: grade.feedback ?? g.feedback }
              : g,
          )
        : [
            ...page.grades,
            {
              id: `optimistic:${grade.assignmentId}:${grade.studentId}`,
              assignmentId: grade.assignmentId,
              studentId: grade.studentId,
              score: grade.score,
              feedback: grade.feedback ?? null,
              createdAt: '',
              updatedAt: '',
            } satisfies Grade,
          ]
      return { ...page, grades }
    }),
  })
  return prev
}

function invalidateGradebookSide(qc: QueryClient, classroomId: string) {
  void qc.invalidateQueries({ queryKey: qk.classrooms.gradebook(classroomId) })
  // Every grade write enqueues a per-student risk recompute server-side.
  void qc.invalidateQueries({ queryKey: ['classrooms', 'risk-scores', classroomId] })
  void qc.invalidateQueries({ queryKey: qk.classrooms.dashboard(classroomId) })
}

/** Create / overwrite a grade with no change-reason (new cell). Optimistic. */
export function useUpsertGrade(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpsertGradeInput): Promise<Grade> =>
      call(api.POST('/grades', { body: input })),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: qk.classrooms.gradebook(classroomId) })
      const previous = patchGradebook(qc, classroomId, input)
      return { previous }
    },
    onError: (_e, _input, ctx) => {
      if (ctx?.previous)
        qc.setQueryData(qk.classrooms.gradebook(classroomId), ctx.previous)
    },
    onSettled: () => invalidateGradebookSide(qc, classroomId),
  })
}

/** Edit an existing grade — `reason` is required and recorded in GradeChangeLog. Optimistic. */
export function useUpdateGrade(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      id: string
      assignmentId: string
      studentId: string
      score: number | null
      feedback?: string | null | undefined
      reason: GradeUpdateReason
    }): Promise<Grade> =>
      call(
        api.PATCH('/grades/{id}', {
          params: { path: { id: vars.id } },
          body: {
            score: vars.score,
            reason: vars.reason,
            // Only touch feedback when the editor supplied one; otherwise leave it.
            ...(vars.feedback !== undefined ? { feedback: vars.feedback } : {}),
          },
        }),
      ),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: qk.classrooms.gradebook(classroomId) })
      const previous = patchGradebook(qc, classroomId, vars)
      return { previous }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.previous)
        qc.setQueryData(qk.classrooms.gradebook(classroomId), ctx.previous)
    },
    onSettled: () => invalidateGradebookSide(qc, classroomId),
  })
}

export function useDeleteGrade(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/grades/{id}', { params: { path: { id } } })),
    onSettled: () => invalidateGradebookSide(qc, classroomId),
  })
}

/** Bulk upsert (spreadsheet paste). Body is a bare array. Optimistic across cells. */
export function useBulkGrades(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (rows: UpsertGradeInput[]) =>
      call(api.POST('/grades/bulk', { body: rows })),
    onMutate: async (rows) => {
      await qc.cancelQueries({ queryKey: qk.classrooms.gradebook(classroomId) })
      const previous = qc.getQueryData<GradebookCache>(qk.classrooms.gradebook(classroomId))
      for (const row of rows) patchGradebook(qc, classroomId, row)
      return { previous }
    },
    onError: (_e, _rows, ctx) => {
      if (ctx?.previous)
        qc.setQueryData(qk.classrooms.gradebook(classroomId), ctx.previous)
    },
    onSettled: () => invalidateGradebookSide(qc, classroomId),
  })
}

// --- Grade categories (weights for row totals) ---

export function useGradeCategories(classroomId: string | undefined) {
  return useQuery({
    queryKey: classroomId
      ? qk.classrooms.gradeCategories(classroomId)
      : qk.classrooms.gradeCategories('__noop__'),
    enabled: Boolean(classroomId),
    queryFn: async (): Promise<GradeCategory[]> =>
      call(
        api.GET('/classrooms/{id}/grade-categories', {
          params: { path: { id: classroomId! } },
        }),
      ),
  })
}

export function useCreateGradeCategory(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<GradeCategory> =>
      call(
        api.POST('/classrooms/{id}/grade-categories', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.gradeCategories(classroomId) }),
  })
}

export function useUpdateGradeCategory(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/grade-categories/{id}', { params: { path: { id } }, body })),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.gradeCategories(classroomId) }),
  })
}

export function useDeleteGradeCategory(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/grade-categories/{id}', { params: { path: { id } } })),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.gradeCategories(classroomId) }),
  })
}
