'use client'

import '@/styles/desk-tokens.css'
import '@/styles/desk-kit.css'
import '@/styles/desk-states.css'
import { RouteError } from '@/components/errors/RouteError'

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="yd yd-solo">
      <main>
        <RouteError error={error} reset={reset} />
      </main>
    </div>
  )
}
