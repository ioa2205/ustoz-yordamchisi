import type { Job } from 'bullmq'

/** Normalized status for admin async jobs (exports, bulk, GDPR). */
export interface AdminJobStatus {
  jobId: string
  status: 'pending' | 'active' | 'completed' | 'failed' | 'unknown'
  progress: number
  signedUrl: string | null
  result: unknown
  error: string | null
}

/** Map a BullMQ job to a polling-friendly status payload. */
export async function describeJob(
  job: Job | undefined,
  jobId: string,
): Promise<AdminJobStatus> {
  if (!job) {
    return { jobId, status: 'unknown', progress: 0, signedUrl: null, result: null, error: null }
  }
  const state = await job.getState()
  const status: AdminJobStatus['status'] =
    state === 'completed'
      ? 'completed'
      : state === 'failed'
        ? 'failed'
        : state === 'active'
          ? 'active'
          : 'pending'
  const ret = job.returnvalue as { signedUrl?: string } | null | undefined
  return {
    jobId,
    status,
    progress: typeof job.progress === 'number' ? job.progress : 0,
    signedUrl: ret?.signedUrl ?? null,
    result: job.returnvalue ?? null,
    error: status === 'failed' ? (job.failedReason ?? 'failed') : null,
  }
}
