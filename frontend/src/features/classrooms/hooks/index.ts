'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { Classroom, ClassroomDashboard, Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { toPage } from '@/features/_shared/pagination'

export interface UseClassroomsParams {
  search?: string | undefined
  archived?: boolean | undefined
  pageSize?: number | undefined
}

export function useClassrooms(
  params: UseClassroomsParams = {},
  options: { enabled?: boolean | undefined } = {},
) {
  return useInfiniteQuery({
    queryKey: qk.classrooms.list(params),
    enabled: options.enabled ?? true,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Classroom>> => {
      const query: Record<string, unknown> = {}
      // Backend `classroomListQuerySchema` uses `q` (not `search`) + `archived`.
      if (params.search) query.q = params.search
      if (params.archived !== undefined) query.archived = params.archived
      if (params.pageSize) query.limit = params.pageSize
      if (pageParam) query.cursor = pageParam
      return toPage(await call(api.GET('/classrooms', { params: { query } })))
    },
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  })
}

export function useClassroom(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.classrooms.detail(id) : qk.classrooms.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async (): Promise<Classroom> =>
      call(api.GET('/classrooms/{id}', { params: { path: { id: id! } } })),
  })
}

export function useClassroomDashboard(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.classrooms.dashboard(id) : qk.classrooms.dashboard('__noop__'),
    enabled: Boolean(id),
    queryFn: async (): Promise<ClassroomDashboard> =>
      call(api.GET('/classrooms/{id}/dashboard', { params: { path: { id: id! } } })),
  })
}

export function useCreateClassroom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<Classroom> =>
      call(api.POST('/classrooms', { body })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
    },
  })
}

export function useUpdateClassroom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/classrooms/{id}', { params: { path: { id } }, body })),
    onSuccess: (data, vars) => {
      queryClient.setQueryData(qk.classrooms.detail(vars.id), data)
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
    },
  })
}

export function useArchiveClassroom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.POST('/classrooms/{id}/archive', { params: { path: { id } } })),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: qk.classrooms.detail(id) })
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
    },
  })
}

export function useUnarchiveClassroom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.POST('/classrooms/{id}/unarchive', { params: { path: { id } } })),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: qk.classrooms.detail(id) })
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
    },
  })
}

export function useDeleteClassroom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/classrooms/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
    },
  })
}
