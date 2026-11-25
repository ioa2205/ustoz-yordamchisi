'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import type { Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { useJob } from '@/lib/jobs/useJob'
import { nextCursorParam } from '@/features/_shared/pagination'

export interface UsePresentationsParams {
  q?: string | undefined
  subject?: string | undefined
  gradeLevel?: string | undefined
  tags?: string[] | undefined
}

export function usePresentations(params: UsePresentationsParams = {}) {
  return useInfiniteQuery({
    queryKey: qk.presentations.list(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Record<string, unknown>>> => {
      const query: Record<string, unknown> = {}
      if (params.q) query.q = params.q
      if (params.subject) query.subject = params.subject
      if (params.gradeLevel) query.gradeLevel = params.gradeLevel
      if (params.tags?.length) query.tags = params.tags.join(',')
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/presentations', { params: { query } }))
    },
    getNextPageParam: (last) => nextCursorParam(last),
  })
}

export function usePresentation(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.presentations.detail(id) : qk.presentations.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async () =>
      call(api.GET('/presentations/{id}', { params: { path: { id: id! } } })),
  })
}

export function useCreatePresentation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/presentations', { body })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presentations', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useGeneratePresentation() {
  const queryClient = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/presentations/generate', { body })),
    onSuccess: (data) => {
      setJobId(data.jobId)
      void queryClient.invalidateQueries({ queryKey: ['presentations', 'list'] })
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

export function useUpdatePresentation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/presentations/{id}', { params: { path: { id } }, body })),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: qk.presentations.detail(id) })
      const previous = queryClient.getQueryData(qk.presentations.detail(id))
      if (previous && typeof previous === 'object') {
        queryClient.setQueryData(qk.presentations.detail(id), { ...previous, ...body })
      }
      return { previous }
    },
    onError: (_e, { id }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(qk.presentations.detail(id), ctx.previous)
    },
    onSettled: (_d, _e, { id }) => {
      void queryClient.invalidateQueries({ queryKey: qk.presentations.detail(id) })
      void queryClient.invalidateQueries({ queryKey: ['presentations', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useDeletePresentation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/presentations/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presentations', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useExportPresentation(id: string | undefined) {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: { format: 'pptx' | 'pdf' }) => {
      if (!id) throw new Error('Presentation id is required for export')
      return call(
        api.POST('/presentations/{id}/export', { params: { path: { id } }, body }),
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
