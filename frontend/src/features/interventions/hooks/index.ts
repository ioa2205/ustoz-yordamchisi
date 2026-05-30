'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import type {
  Intervention,
  InterventionStatus,
  Paginated,
  RiskScore,
} from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { toPage } from '@/features/_shared/pagination'
import { useJob } from '@/lib/jobs/useJob'

export function useInterventions(classroomId: string | undefined) {
  return useQuery({
    queryKey: classroomId
      ? qk.classrooms.interventions(classroomId)
      : qk.classrooms.interventions('__noop__'),
    enabled: Boolean(classroomId),
    queryFn: async (): Promise<Intervention[]> =>
      call(
        api.GET('/classrooms/{id}/interventions', {
          params: { path: { id: classroomId! } },
        }),
      ),
  })
}

function patchInterventionStatus(
  qc: QueryClient,
  classroomId: string,
  id: string,
  status: InterventionStatus,
): Intervention[] | undefined {
  const key = qk.classrooms.interventions(classroomId)
  const prev = qc.getQueryData<Intervention[]>(key)
  if (!prev) return undefined
  qc.setQueryData<Intervention[]>(
    key,
    prev.map((i) => (i.id === id ? { ...i, status } : i)),
  )
  return prev
}

export function useCreateIntervention(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<Intervention> =>
      call(
        api.POST('/classrooms/{id}/interventions', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.interventions(classroomId) }),
  })
}

export function useUpdateIntervention(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }): Promise<Intervention> =>
      call(api.PATCH('/interventions/{id}', { params: { path: { id } }, body })),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.interventions(classroomId) }),
  })
}

/**
 * Move an intervention to a new status (kanban drag). Uses the dedicated
 * lifecycle endpoints where they map (so startedAt/completedAt get set), else a
 * generic PATCH. Optimistic on the board cache.
 */
export function useMoveIntervention(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; status: InterventionStatus }): Promise<Intervention> => {
      const { id, status } = vars
      if (status === 'IN_PROGRESS')
        return call(api.POST('/interventions/{id}/start', { params: { path: { id } } }))
      if (status === 'COMPLETED')
        return call(api.POST('/interventions/{id}/complete', { params: { path: { id } } }))
      if (status === 'CANCELLED')
        return call(api.POST('/interventions/{id}/dismiss', { params: { path: { id } } }))
      return call(api.PATCH('/interventions/{id}', { params: { path: { id } }, body: { status } }))
    },
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: qk.classrooms.interventions(classroomId) })
      const previous = patchInterventionStatus(qc, classroomId, vars.id, vars.status)
      return { previous }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.previous)
        qc.setQueryData(qk.classrooms.interventions(classroomId), ctx.previous)
    },
    onSettled: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.interventions(classroomId) }),
  })
}

export function useAddInterventionNote(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) =>
      call(api.POST('/interventions/{id}/notes', { params: { path: { id } }, body: { body } })),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.interventions(classroomId) }),
  })
}

export function useDeleteIntervention(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/interventions/{id}', { params: { path: { id } } })),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: qk.classrooms.interventions(classroomId) }),
  })
}

// --- Risk scores ---

export interface UseRiskScoresParams {
  level?: string | undefined
  recomputed?: boolean | undefined
}

export function useRiskScores(classroomId: string | undefined, params: UseRiskScoresParams = {}) {
  return useInfiniteQuery({
    queryKey: classroomId
      ? qk.classrooms.riskScores(classroomId, params)
      : qk.classrooms.riskScores('__noop__', params),
    enabled: Boolean(classroomId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<RiskScore>> => {
      const query: Record<string, unknown> = { limit: 100 }
      if (params.level) query.level = params.level
      if (params.recomputed !== undefined) query.recomputed = params.recomputed
      if (pageParam) query.cursor = pageParam
      return toPage(
        await call(
          api.GET('/classrooms/{id}/risk-scores', {
            params: { path: { id: classroomId! }, query },
          }),
        ),
      )
    },
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  })
}

/** Enqueue a class-wide risk recompute; follow the job and refresh on completion. */
export function useRecomputeRisk(classroomId: string) {
  const qc = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async () =>
      call(
        api.POST('/classrooms/{id}/risk-scores/recompute', {
          params: { path: { id: classroomId } },
        }),
      ),
    onSuccess: (data) => setJobId(data.jobId),
  })
  return {
    recompute: mutation.mutate,
    isPending: mutation.isPending,
    jobId,
    job,
    refresh: () => {
      void qc.invalidateQueries({ queryKey: ['classrooms', 'risk-scores', classroomId] })
      void qc.invalidateQueries({ queryKey: qk.classrooms.dashboard(classroomId) })
    },
    reset: () => {
      setJobId(undefined)
      mutation.reset()
    },
  }
}
