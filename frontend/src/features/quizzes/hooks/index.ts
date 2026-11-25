'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useCallback, useMemo, useRef, useState } from 'react'
import type { Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { useJob } from '@/lib/jobs/useJob'
import { nextCursorParam } from '@/features/_shared/pagination'

export interface UseQuizzesParams {
  q?: string | undefined
  subject?: string | undefined
  gradeLevel?: string | undefined
  tags?: string[] | undefined
}

export function useQuizzes(params: UseQuizzesParams = {}) {
  return useInfiniteQuery({
    queryKey: qk.quizzes.list(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Record<string, unknown>>> => {
      const query: Record<string, unknown> = {}
      if (params.q) query.q = params.q
      if (params.subject) query.subject = params.subject
      if (params.gradeLevel) query.gradeLevel = params.gradeLevel
      if (params.tags?.length) query.tags = params.tags.join(',')
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/quizzes', { params: { query } }))
    },
    getNextPageParam: (last) => nextCursorParam(last),
  })
}

export function useQuiz(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.quizzes.detail(id) : qk.quizzes.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async () =>
      call(api.GET('/quizzes/{id}', { params: { path: { id: id! } } })),
  })
}

export function useCreateQuiz() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/quizzes', { body })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quizzes', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useGenerateQuiz() {
  const queryClient = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/quizzes/generate', { body })),
    onSuccess: (data) => {
      setJobId(data.jobId)
      void queryClient.invalidateQueries({ queryKey: ['quizzes', 'list'] })
    },
  })
  return {
    enqueue: mutation.mutate,
    isPending: mutation.isPending,
    jobId,
    job,
    reset: () => {
      setJobId(undefined)
      mutation.reset()
    },
  }
}

export function useUpdateQuiz() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/quizzes/{id}', { params: { path: { id } }, body })),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: qk.quizzes.detail(id) })
      const previous = queryClient.getQueryData(qk.quizzes.detail(id))
      if (previous && typeof previous === 'object') {
        queryClient.setQueryData(qk.quizzes.detail(id), { ...previous, ...body })
      }
      return { previous }
    },
    onError: (_e, { id }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(qk.quizzes.detail(id), ctx.previous)
    },
    onSettled: (_d, _e, { id }) => {
      void queryClient.invalidateQueries({ queryKey: qk.quizzes.detail(id) })
      void queryClient.invalidateQueries({ queryKey: ['quizzes', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useDeleteQuiz() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/quizzes/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quizzes', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

/**
 * Trigger AI grading of a scanned paper quiz. Body carries the uploaded
 * fileId returned by /files/uploads (R2 signed-URL upload completes first).
 */
export function useScanQuiz(id: string | undefined) {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: {
      fileId: string
      studentId?: string | undefined
    }) => {
      if (!id) throw new Error('Quiz id is required for scan')
      return call(
        api.POST('/quizzes/{id}/scan', { params: { path: { id } }, body }),
      )
    },
    onSuccess: (data) => setJobId(data.jobId),
  })
  const stateRef = useRef({ jobId, isIdle: mutation.isIdle, reset: mutation.reset })
  stateRef.current = { jobId, isIdle: mutation.isIdle, reset: mutation.reset }

  const reset = useCallback(() => {
    if (stateRef.current.jobId !== undefined) setJobId(undefined)
    if (!stateRef.current.isIdle) stateRef.current.reset()
  }, [])

  return useMemo(
    () => ({
      scan: mutation.mutate,
      isPending: mutation.isPending,
      jobId,
      job,
      reset,
    }),
    [mutation.mutate, mutation.isPending, jobId, job, reset],
  )
}

/** Export a quiz to PDF or DOCX. Tracks the export job. */
export function useExportQuiz(id: string | undefined) {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: { format: 'pdf' | 'docx' }) => {
      if (!id) throw new Error('Quiz id is required for export')
      return call(
        api.POST('/quizzes/{id}/export', { params: { path: { id } }, body }),
      )
    },
    onSuccess: (data) => setJobId(data.jobId),
  })
  return {
    exportAs: mutation.mutate,
    isPending: mutation.isPending,
    jobId,
    job,
    reset: () => {
      setJobId(undefined)
      mutation.reset()
    },
  }
}
