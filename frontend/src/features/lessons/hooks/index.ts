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

export interface UseLessonsParams {
  q?: string | undefined
  subject?: string | undefined
  gradeLevel?: string | undefined
  language?: string | undefined
  tags?: string[] | undefined
  classroomId?: string | undefined
}

export function useLessons(
  params: UseLessonsParams = {},
  options?: { enabled?: boolean | undefined },
) {
  return useInfiniteQuery({
    queryKey: qk.lessons.list(params),
    enabled: options?.enabled ?? true,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Record<string, unknown>>> => {
      const query: Record<string, string> = {}
      if (params.q) query.q = params.q
      if (params.subject) query.subject = params.subject
      if (params.gradeLevel) query.gradeLevel = params.gradeLevel
      if (params.language) query.language = params.language
      if (params.tags?.length) query.tags = params.tags.join(',')
      if (params.classroomId) query.classroomId = params.classroomId
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/lessons', { params: { query } }))
    },
    getNextPageParam: (last) => nextCursorParam(last),
  })
}

export function useLesson(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.lessons.detail(id) : qk.lessons.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async () =>
      call(api.GET('/lessons/{id}', { params: { path: { id: id! } } })),
  })
}

/** Enqueue an AI lesson generation and follow the resulting job. */
export function useGenerateLesson() {
  const queryClient = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/lessons/generate', { body })),
    onSuccess: (data) => {
      setJobId(data.jobId)
      void queryClient.invalidateQueries({ queryKey: ['lessons', 'list'] })
    },
  })
  return {
    enqueue: mutation.mutate,
    enqueueAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    jobId,
    job,
    reset: () => {
      setJobId(undefined)
      mutation.reset()
    },
  }
}

/** Optimistic PATCH for inline edits. */
export function useUpdateLesson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/lessons/{id}', { params: { path: { id } }, body })),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: qk.lessons.detail(id) })
      const previous = queryClient.getQueryData(qk.lessons.detail(id))
      if (previous && typeof previous === 'object') {
        const { reviewed: _reviewed, ...rest } = body
        const prevReviewedAt = (previous as { reviewedAt?: string | null }).reviewedAt ?? null
        queryClient.setQueryData(qk.lessons.detail(id), {
          ...previous,
          ...rest,
          reviewedAt: prevReviewedAt ?? new Date().toISOString(),
        })
      }
      return { previous }
    },
    onError: (_e, { id }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(qk.lessons.detail(id), ctx.previous)
    },
    onSettled: (_data, _e, { id }) => {
      void queryClient.invalidateQueries({ queryKey: qk.lessons.detail(id) })
      void queryClient.invalidateQueries({ queryKey: ['lessons', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useDuplicateLesson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.POST('/lessons/{id}/duplicate', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lessons', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useDeleteLesson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/lessons/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lessons', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

/** Refine a lesson via AI. Returns jobId; result becomes the new lesson content. */
export function useRefineLesson(id: string | undefined) {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: { instruction: string; mode?: 'overwrite' | 'append' }) => {
      if (!id) throw new Error('Lesson id is required for refine')
      return call(
        api.POST('/lessons/{id}/refine', { params: { path: { id } }, body }),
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
      refine: mutation.mutate,
      refineAsync: mutation.mutateAsync,
      isPending: mutation.isPending,
      isError: mutation.isError,
      jobId,
      job,
      reset,
    }),
    [
      mutation.mutate,
      mutation.mutateAsync,
      mutation.isPending,
      mutation.isError,
      jobId,
      job,
      reset,
    ],
  )
}

/** Export a lesson to PDF (or DOCX). Tracks the export job. */
export function useExportLesson(id: string | undefined) {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: { format: 'pdf' | 'docx' }) => {
      if (!id) throw new Error('Lesson id is required for export')
      return call(
        api.POST('/lessons/{id}/export', { params: { path: { id } }, body }),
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
