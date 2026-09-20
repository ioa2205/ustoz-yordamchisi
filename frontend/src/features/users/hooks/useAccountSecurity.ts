'use client'

import { useMutation } from '@tanstack/react-query'
import { api, call } from '@/lib/api/client'

/**
 * Change the password. A wrong current password answers 401, which the
 * client would otherwise treat as an expired session and retry after a
 * refresh; `x-skip-refresh` hands the 401 straight back so the form can say
 * what was wrong. Errors are shown in the form, not as a toast.
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: { currentPassword: string; newPassword: string }) =>
      call(api.POST('/auth/password/change', { body, headers: { 'x-skip-refresh': '1' } })),
    meta: { silentError: true },
  })
}

/** Revoke every session of this account, this one included. */
export function useLogoutAll() {
  return useMutation({
    mutationFn: async () => call(api.POST('/auth/logout/all', {})),
  })
}
