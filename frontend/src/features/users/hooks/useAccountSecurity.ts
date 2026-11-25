'use client'

import { useMutation } from '@tanstack/react-query'
import { api, call } from '@/lib/api/client'

function accountSecurityBase() {
  return window.location.origin + '/api/account-security'
}

/** A wrong current password returns 401. Hand it to the form without an automatic refresh. */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: { currentPassword: string; newPassword: string }) =>
      call(api.POST('/auth/password/change', {
        baseUrl: accountSecurityBase(),
        body,
        headers: { 'x-skip-refresh': '1' },
      })),
    meta: { silentError: true },
  })
}

/** Revoke every session of this account, this one included. */
export function useLogoutAll() {
  return useMutation({
    mutationFn: async () => call(api.POST('/auth/logout/all', { baseUrl: accountSecurityBase() })),
  })
}
