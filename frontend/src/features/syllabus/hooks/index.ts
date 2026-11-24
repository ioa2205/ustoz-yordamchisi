'use client'

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { SyllabusTopic, SyllabusUnit } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export type { SyllabusTopic, SyllabusUnit } from '@app/types'
export interface ClassroomSyllabus {
  units: SyllabusUnit[]
}

export function useClassroomSyllabus(classroomId: string | undefined) {
  return useQuery({
    queryKey: classroomId ? qk.classrooms.syllabus(classroomId) : qk.classrooms.syllabus('__noop__'),
    enabled: Boolean(classroomId),
    queryFn: async (): Promise<ClassroomSyllabus> =>
      call(api.GET('/classrooms/{id}/syllabus', { params: { path: { id: classroomId! } } })),
  })
}

function invalidateSyllabus(qc: QueryClient, classroomId: string) {
  void qc.invalidateQueries({ queryKey: qk.classrooms.syllabus(classroomId) })
}

export function useCreateUnit(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { title: string; description?: string | null | undefined }): Promise<SyllabusUnit> =>
      call(
        api.POST('/classrooms/{id}/syllabus/units', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
    onSuccess: () => invalidateSyllabus(qc, classroomId),
  })
}

export function useUpdateUnit(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { title?: string | undefined; description?: string | null | undefined } }) =>
      call(api.PATCH('/syllabus/units/{id}', { params: { path: { id } }, body })),
    onSuccess: () => invalidateSyllabus(qc, classroomId),
  })
}

export function useDeleteUnit(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/syllabus/units/{id}', { params: { path: { id } } })),
    onSuccess: () => invalidateSyllabus(qc, classroomId),
  })
}

export function useCreateTopic(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ unitId, body }: { unitId: string; body: { title: string; description?: string | null | undefined } }): Promise<SyllabusTopic> =>
      call(
        api.POST('/syllabus/units/{id}/topics', {
          params: { path: { id: unitId } },
          body,
        }),
      ),
    onSuccess: () => invalidateSyllabus(qc, classroomId),
  })
}

export function useUpdateTopic(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { title?: string | undefined; description?: string | null | undefined } }) =>
      call(api.PATCH('/syllabus/topics/{id}', { params: { path: { id } }, body })),
    onSuccess: () => invalidateSyllabus(qc, classroomId),
  })
}

export function useDeleteTopic(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/syllabus/topics/{id}', { params: { path: { id } } })),
    onSuccess: () => invalidateSyllabus(qc, classroomId),
  })
}

/** Reorder units. Optimistic: reorder the cached units to match `unitIds`. */
export function useReorderUnits(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (unitIds: string[]) =>
      call(
        api.PATCH('/syllabus/units/reorder', {
          body: { classroomId, unitIds },
        }),
      ),
    onMutate: async (unitIds) => {
      const key = qk.classrooms.syllabus(classroomId)
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<ClassroomSyllabus>(key)
      if (previous) {
        const byId = new Map(previous.units.map((u) => [u.id, u]))
        const reordered = unitIds
          .map((id, index) => {
            const u = byId.get(id)
            return u ? { ...u, order: index } : undefined
          })
          .filter((u): u is SyllabusUnit => Boolean(u))
        qc.setQueryData<ClassroomSyllabus>(key, { units: reordered })
      }
      return { previous }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(qk.classrooms.syllabus(classroomId), ctx.previous)
    },
    onSettled: () => invalidateSyllabus(qc, classroomId),
  })
}

/** Reorder topics within a unit. Optimistic. */
export function useReorderTopics(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ unitId, topicIds }: { unitId: string; topicIds: string[] }) =>
      call(api.PATCH('/syllabus/topics/reorder', { body: { unitId, topicIds } })),
    onMutate: async ({ unitId, topicIds }) => {
      const key = qk.classrooms.syllabus(classroomId)
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<ClassroomSyllabus>(key)
      if (previous) {
        qc.setQueryData<ClassroomSyllabus>(key, {
          units: previous.units.map((u) => {
            if (u.id !== unitId) return u
            const byId = new Map(u.topics.map((t) => [t.id, t]))
            const reordered = topicIds
              .map((id, index) => {
                const t = byId.get(id)
                return t ? { ...t, order: index } : undefined
              })
              .filter((t): t is SyllabusTopic => Boolean(t))
            return { ...u, topics: reordered }
          }),
        })
      }
      return { previous }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(qk.classrooms.syllabus(classroomId), ctx.previous)
    },
    onSettled: () => invalidateSyllabus(qc, classroomId),
  })
}
