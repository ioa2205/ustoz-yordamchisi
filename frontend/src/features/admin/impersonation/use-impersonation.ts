'use client'

import { useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@app/ui'
import { qk } from '@/lib/query/keys'
import {
  getImpersonation,
  setImpersonation,
  subscribeImpersonation,
  type ImpersonationContext,
} from '@/lib/api/impersonation-token'
import { adminApi } from '../api/client'
import { routes } from '@/lib/routes'

/** Reactive view of the in-memory impersonation context (null when not active). */
export function useImpersonationContext(): ImpersonationContext | null {
  return useSyncExternalStore(subscribeImpersonation, getImpersonation, () => null)
}

/**
 * Start/end impersonation. `start` swaps the in-memory bearer to the returned
 * impersonation token and drops the admin into the public app as the target;
 * `end` clears it, returns to the admin's own token, and routes back to the
 * overview. Both invalidate `whoami` so gating recomputes immediately.
 */
export function useImpersonation() {
  const router = useRouter()
  const qc = useQueryClient()

  const start = useMutation({
    mutationFn: (vars: { targetUserId: string; reason: string }) =>
      adminApi.impersonation.start(vars),
    onSuccess: (res) => {
      setImpersonation({
        token: res.accessToken,
        sessionId: res.impersonationSessionId,
        expiresAt: res.expiresAt,
        startedAt: new Date().toISOString(),
        target: {
          id: res.targetUser.id,
          email: res.targetUser.email,
          fullName: res.targetUser.fullName,
        },
      })
      void qc.invalidateQueries({ queryKey: qk.admin.whoami() })
      void qc.invalidateQueries({ queryKey: qk.admin.impersonation.active() })
      router.push(routes.today())
    },
  })

  const end = useMutation({
    mutationFn: () => adminApi.impersonation.end(),
    onSuccess: () => {
      setImpersonation(null)
      void qc.invalidateQueries({ queryKey: qk.admin.whoami() })
      void qc.invalidateQueries({ queryKey: qk.admin.impersonation.active() })
      router.push('/admin/overview')
    },
    onError: () => {
      // Even if the server call fails, drop the local override so the admin is
      // not stranded acting as the target.
      setImpersonation(null)
      void qc.invalidateQueries({ queryKey: qk.admin.whoami() })
      toast.error('Could not end impersonation cleanly; reverted locally.')
    },
  })

  return { start, end }
}
