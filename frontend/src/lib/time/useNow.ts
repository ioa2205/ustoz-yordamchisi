'use client'

import { useEffect, useState } from 'react'

/**
 * Viewer's wall clock after hydration (P-16). Returns `null` during SSR and on
 * the first client render so time-based UI never disagrees between UTC servers
 * and UTC+5 browsers.
 */
export function useNow(tickMs = 30_000): Date | null {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const id = window.setInterval(() => setNow(new Date()), tickMs)
    return () => window.clearInterval(id)
  }, [tickMs])

  return now
}
