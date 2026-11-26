'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import { getImpersonation, subscribeImpersonation } from '@/lib/api/impersonation-token'

const ImpersonationBannerActive = dynamic(
  () => import('./ImpersonationBannerActive').then((m) => m.ImpersonationBannerActive),
  { ssr: false },
)

/**
 * Full-width, persistent impersonation banner. Loads its UI lazily only once
 * an impersonation token is active so normal teacher/public loads stay light.
 */
export function ImpersonationBanner() {
  const ctx = useSyncExternalStore(subscribeImpersonation, getImpersonation, () => null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    if (ctx) setMounted(true)
  }, [ctx])

  if (!ctx && !mounted) return null
  return <ImpersonationBannerActive />
}
