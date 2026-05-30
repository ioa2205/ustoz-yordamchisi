'use client'

import { useMutation } from '@tanstack/react-query'
import { api, call } from '@/lib/api/client'

/**
 * Request a presigned upload URL. The caller then PUTs the file to the URL
 * returned here; that bytes-handoff is done with native `fetch`, not the
 * typed client, because the upload host is S3-compatible (no API schema).
 */
export function useRequestUploadUrl() {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      call(api.POST('/files/uploads', { body })),
  })
}
