'use client'

import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api, call } from '@/lib/api/client'
import { useJob } from '@/lib/jobs/useJob'

/**
 * CANONICAL PATTERN — pessimistic mutation with job-status follow-up.
 *
 * Lesson generation is async on the backend (AI gateway → BullMQ).
 * The mutation returns immediately with `{ jobId }`; the hook then keeps
 * a local `jobId` state and feeds it to `useJob`, which prefers socket
 * updates and falls back to polling. The UI consumes a unified
 * `{ status, result }` shape — it does not care which transport delivered it.
 *
 * Use when:
 *   - The work is too slow to await synchronously (>2 s realistically).
 *   - You want progress / partial results streamed back.
 */
export function useGenerateLesson() {
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)

  const mutation = useMutation({
    mutationFn: async (input: {
      classroomId: string
      topic: string
      gradeLevel?: string
      durationMinutes?: number
    }) => {
      return call(api.POST('/lessons/generate', { body: input }))
    },
    onSuccess: (data) => {
      setJobId(data.jobId)
    },
  })

  return {
    enqueue: mutation.mutate,
    enqueueAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
    jobId,
    status: job?.status,
    progress: job?.progress,
    result: job?.result,
    jobError: job?.error,
    reset: () => {
      setJobId(undefined)
      mutation.reset()
    },
  }
}
