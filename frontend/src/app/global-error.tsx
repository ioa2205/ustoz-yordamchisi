'use client'

import { ErrorState } from '@app/ui'
import '../styles/globals.css'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen items-center justify-center p-6">
          <div className="w-full max-w-lg">
            <ErrorState
              title="The application could not start"
              description={error.message}
              reference={error.digest ?? 'unavailable'}
              onRetry={reset}
            />
          </div>
        </main>
      </body>
    </html>
  )
}
