'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import type { Assignment, Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { toPage } from '@/features/_shared/pagination'
import { useJob } from '@/lib/jobs/useJob'

export interface UseAssignmentsParams {
  type?: string | undefined
  since?: string | undefined
  until?: string | undefined
}

export function useAssignments(classroomId: string | undefined, params: UseAssignmentsParams = {}) {
  return useInfiniteQuery({
    queryKey: classroomId
      ? qk.classrooms.assignments(classroomId, params)
      : qk.classrooms.assignments('__noop__', params),
    enabled: Boolean(classroomId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Assignment>> => {
      const query: Record<string, unknown> = {}
      if (params.type) query.type = params.type
      if (params.since) query.since = params.since
      if (params.until) query.until = params.until
      if (pageParam) query.cursor = pageParam
      return toPage(
        await call(
          api.GET('/classrooms/{id}/assignments', {
            params: { path: { id: classroomId! }, query },
          }),
        ),
      )
    },
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  })
}

export function useAssignment(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.assignments.detail(id) : qk.assignments.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async (): Promise<Assignment> =>
      call(api.GET('/assignments/{id}', { params: { path: { id: id! } } })),
  })
}

function invalidateAssignments(queryClient: ReturnType<typeof useQueryClient>, classroomId?: string) {
  void queryClient.invalidateQueries({
    queryKey: classroomId ? ['classrooms', 'assignments', classroomId] : ['classrooms', 'assignments'],
  })
  void queryClient.invalidateQueries({ queryKey: ['classrooms', 'gradebook'] })
}

export function useCreateAssignment(classroomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<Assignment> =>
      call(
        api.POST('/classrooms/{id}/assignments', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
    onSuccess: () => invalidateAssignments(queryClient, classroomId),
  })
}

export function useUpdateAssignment(classroomId?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }): Promise<Assignment> =>
      call(api.PATCH('/assignments/{id}', { params: { path: { id } }, body })),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.assignments.detail(data.id), data)
      invalidateAssignments(queryClient, classroomId)
    },
  })
}

export function useDeleteAssignment(classroomId?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/assignments/{id}', { params: { path: { id } } })),
    onSuccess: () => invalidateAssignments(queryClient, classroomId),
  })
}

export function useSetAssignmentPublished(classroomId?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, published }: { id: string; published: boolean }): Promise<Assignment> =>
      call(
        published
          ? api.POST('/assignments/{id}/publish', { params: { path: { id } } })
          : api.POST('/assignments/{id}/unpublish', { params: { path: { id } } }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.assignments.detail(data.id), data)
      invalidateAssignments(queryClient, classroomId)
    },
  })
}

/** Enqueue an AI assignment suggestion; follow the resulting job. */
export function useGenerateAssignment(classroomId: string) {
  const queryClient = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(
        api.POST('/classrooms/{id}/assignments/generate', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
    onSuccess: (data) => setJobId(data.jobId),
  })
  return {
    enqueue: mutation.mutate,
    isPending: mutation.isPending,
    jobId,
    job,
    reset: () => {
      setJobId(undefined)
      mutation.reset()
      invalidateAssignments(queryClient, classroomId)
    },
  }
}
