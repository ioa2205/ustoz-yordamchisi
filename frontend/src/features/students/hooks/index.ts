'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import type {
  AttendanceRecord,
  CommunicationLog,
  EnrollmentStatus,
  LearningGoal,
  Paginated,
  Student,
  StudentNote,
} from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { toPage } from '@/features/_shared/pagination'
import { useJob } from '@/lib/jobs/useJob'

export function useStudents(classroomId: string, params: { search?: string | undefined } = {}) {
  return useInfiniteQuery({
    queryKey: qk.students.list(classroomId, params),
    initialPageParam: null as string | null,
    enabled: Boolean(classroomId),
    queryFn: async ({ pageParam }): Promise<Paginated<Student>> => {
      const query: Record<string, unknown> = {}
      if (params.search) query.q = params.search
      if (pageParam) query.cursor = pageParam
      return toPage(
        await call(
          api.GET('/classrooms/{id}/students', {
            params: { path: { id: classroomId }, query },
          }),
        ),
      )
    },
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  })
}

export function useStudent(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.students.detail(id) : qk.students.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async (): Promise<Student> =>
      call(api.GET('/students/{id}', { params: { path: { id: id! } } })),
  })
}

export function useCreateStudent(classroomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<Student> =>
      call(
        api.POST('/classrooms/{id}/students', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] })
    },
  })
}

/** Bulk import (paste/CSV) — returns a job id; pair with `useJob`. */
export function useBulkCreateStudents(classroomId: string) {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<{ jobId: string }> =>
      call(
        api.POST('/classrooms/{id}/students/bulk', {
          params: { path: { id: classroomId } },
          body,
        }),
      ),
  })
}

export function useUpdateStudent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }): Promise<Student> =>
      call(api.PATCH('/students/{id}', { params: { path: { id } }, body })),
    onSuccess: (data, vars) => {
      queryClient.setQueryData(qk.students.detail(vars.id), data)
      void queryClient.invalidateQueries({ queryKey: ['students', 'list'] })
    },
  })
}

export function useDeleteStudent(classroomId?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/students/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: classroomId ? ['students', 'list', classroomId] : ['students', 'list'],
      })
    },
  })
}

export function useEnrollStudent(classroomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (studentId: string) =>
      call(
        api.POST('/classrooms/{id}/enroll', {
          params: { path: { id: classroomId } },
          body: { studentId },
        }),
      ),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] }),
  })
}

export function useUpdateEnrollment(classroomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ enrollmentId, status }: { enrollmentId: string; status: EnrollmentStatus }) =>
      call(
        api.PATCH('/classrooms/{id}/enrollments/{enrollmentId}', {
          params: { path: { id: classroomId, enrollmentId } },
          body: { status },
        }),
      ),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] }),
  })
}

export function useDropEnrollment(classroomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (enrollmentId: string) =>
      call(
        api.DELETE('/classrooms/{id}/enrollments/{enrollmentId}', {
          params: { path: { id: classroomId, enrollmentId } },
        }),
      ),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] }),
  })
}

// --- Profile sub-resources ---

export function useStudentAttendance(studentId: string | undefined) {
  return useQuery({
    queryKey: studentId ? qk.students.attendance(studentId) : qk.students.attendance('__noop__'),
    enabled: Boolean(studentId),
    queryFn: async (): Promise<AttendanceRecord[]> =>
      call(api.GET('/students/{id}/attendance', { params: { path: { id: studentId! } } })),
  })
}

export function useStudentNotes(studentId: string | undefined, classroomId: string | undefined) {
  return useQuery({
    queryKey: studentId ? qk.students.notes(studentId) : qk.students.notes('__noop__'),
    enabled: Boolean(studentId && classroomId),
    queryFn: async (): Promise<StudentNote[]> =>
      call(
        api.GET('/students/{id}/notes', {
          params: { path: { id: studentId! }, query: { classroomId: classroomId! } },
        }),
      ),
  })
}

export function useCreateStudentNote(studentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<StudentNote> =>
      call(api.POST('/student-notes', { body })),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: qk.students.notes(studentId) }),
  })
}

export function useUpdateStudentNote(studentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/student-notes/{id}', { params: { path: { id } }, body })),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: qk.students.notes(studentId) }),
  })
}

export function useDeleteStudentNote(studentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      call(api.DELETE('/student-notes/{id}', { params: { path: { id } } })),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: qk.students.notes(studentId) }),
  })
}

export function useStudentCommunication(studentId: string | undefined) {
  return useQuery({
    queryKey: studentId
      ? qk.students.communication(studentId)
      : qk.students.communication('__noop__'),
    enabled: Boolean(studentId),
    queryFn: async (): Promise<CommunicationLog[]> =>
      call(
        api.GET('/students/{id}/communication-logs', {
          params: { path: { id: studentId! } },
        }),
      ),
  })
}

/** Log a parent/guardian contact. (No AI parent-message endpoint exists yet.) */
export function useCreateCommunicationLog(studentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<CommunicationLog> =>
      call(api.POST('/communication-logs', { body })),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: qk.students.communication(studentId) }),
  })
}

export function useStudentGoals(studentId: string | undefined) {
  return useQuery({
    queryKey: studentId ? qk.students.goals(studentId) : qk.students.goals('__noop__'),
    enabled: Boolean(studentId),
    queryFn: async (): Promise<LearningGoal[]> =>
      call(api.GET('/students/{id}/learning-goals', { params: { path: { id: studentId! } } })),
  })
}

export function useCreateGoal(studentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<LearningGoal> =>
      call(
        api.POST('/students/{id}/learning-goals', {
          params: { path: { id: studentId } },
          body,
        }),
      ),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: qk.students.goals(studentId) }),
  })
}

export function useUpdateGoal(studentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      call(api.PATCH('/learning-goals/{id}', { params: { path: { id } }, body })),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: qk.students.goals(studentId) }),
  })
}

export function useStudentStandards(studentId: string | undefined) {
  return useQuery({
    queryKey: studentId ? qk.students.standards(studentId) : qk.students.standards('__noop__'),
    enabled: Boolean(studentId),
    queryFn: async (): Promise<Array<Record<string, unknown>>> =>
      call(api.GET('/students/{id}/standards', { params: { path: { id: studentId! } } })),
  })
}

/** Enqueue AI intervention suggestions for an at-risk student; follow the job. */
export function useSuggestInterventions() {
  const queryClient = useQueryClient()
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const mutation = useMutation({
    mutationFn: async (studentId: string) =>
      call(
        api.POST('/students/{id}/interventions/suggest', {
          params: { path: { id: studentId } },
        }),
      ),
    onSuccess: (data) => setJobId(data.jobId),
  })
  return {
    suggest: mutation.mutate,
    suggestAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    jobId,
    job,
    reset: () => {
      setJobId(undefined)
      mutation.reset()
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'interventions'] })
    },
  }
}
