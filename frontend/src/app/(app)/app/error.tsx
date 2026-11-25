'use client'

import '@/styles/desk-states.css'
import { RouteError } from '@/components/errors/RouteError'

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="yd-page-state">
      <RouteError error={error} reset={reset} />
    </div>
  )
}
