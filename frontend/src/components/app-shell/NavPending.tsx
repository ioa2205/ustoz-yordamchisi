'use client'

import { useLinkStatus } from 'next/link'
import { Loader2 } from 'lucide-react'

/**
 * Sits inside a nav link and spins from the click until the next page is
 * ready, so a slow page change never reads as a dead click. It fades in after
 * a beat (CSS), so quick changes show nothing.
 */
export function NavPending() {
  const { pending } = useLinkStatus()
  return pending ? <Loader2 className="ua-nav-pending" aria-hidden="true" /> : null
}
