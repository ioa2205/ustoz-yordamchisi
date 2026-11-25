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

export interface UseResourcesParams {
  q?: string | undefined
  subject?: string | undefined
  gradeLevel?: string | undefined
  tags?: string[] | undefined
  kind?: 'WORKSHEET' | 'EXERCISES' | 'READING' | 'STUDY_GUIDE' | undefined
}

export function useResources(params: UseResourcesParams = {}) {
  return useInfiniteQuery({
    queryKey: qk.resources.list(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Record<string, unknown>>> => {
      const query: Record<string, unknown> = {}
      if (params.q) query.q = params.q
      if (params.subject) query.subject = params.subject
      if (params.gradeLevel) query.gradeLevel = params.gradeLevel
      if (params.kind) query.kind = params.kind
      if (params.tags?.length) query.tags = params.tags.join(',')
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/resources', { params: { query } }))
    },
    getNextPageParam: (last) => nextCursorParam(last),
  })
}

export function useResource(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.resources.detail(id) : qk.resources.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async () =>
      call(api.GET('/resources/{id}', { params: { path: { id: id! } } })),
  })
}

export function useCreateResource() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/resources', { body })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resources', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useGenerateResource() {
  const queryClient = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/resources/generate', { body })),
    onSuccess: (data) => {
      setJobId(data.jobId)
      void queryClient.invalidateQueries({ queryKey: ['resources', 'list'] })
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

export function useUpdateResource() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/resources/{id}', { params: { path: { id } }, body })),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: qk.resources.detail(id) })
      const previous = queryClient.getQueryData(qk.resources.detail(id))
      if (previous && typeof previous === 'object') {
        queryClient.setQueryData(qk.resources.detail(id), { ...previous, ...body })
      }
      return { previous }
    },
    onError: (_e, { id }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(qk.resources.detail(id), ctx.previous)
    },
    onSettled: (_d, _e, { id }) => {
      void queryClient.invalidateQueries({ queryKey: qk.resources.detail(id) })
      void queryClient.invalidateQueries({ queryKey: ['resources', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useDeleteResource() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/resources/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resources', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}

export function useExportResource(id: string | undefined) {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: { format: 'pdf' | 'docx' }) => {
      if (!id) throw new Error('Resource id is required for export')
      return call(
        api.POST('/resources/{id}/export', { params: { path: { id } }, body }),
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
