'use client'

import '@/styles/desk-tokens.css'
import '@/styles/desk-kit.css'
import '@/styles/desk-states.css'
import { useEffect } from 'react'
import { Problem } from '@/components/desk/States'
import appMessages from '../../messages/en/app.json'
import { onest } from './onest'

const { states } = appMessages

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    const explicit = document.cookie.match(/(?:^|; )app-theme=(light|dark)(?:;|$)/)?.[1]
    const dark = explicit ? explicit === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.classList.toggle('dark', dark)
  }, [])

  return (
    <html lang="en" className={onest.variable}>
      <body className="yd-solo-body">
        <div className="yd yd-solo">
          <main>
            <Problem
              className="yd-route-problem"
              titleAs="h1"
              title={states.errorTitle}
              body={
                <>
                  {states.errorBody}
                  {error.digest ? (
                    <span className="yd-route-reference">{states.reference.replace('{id}', error.digest)}</span>
                  ) : null}
                </>
              }
              retryLabel={states.retry}
              onRetry={reset}
            />
          </main>
        </div>
      </body>
    </html>
  )
}
