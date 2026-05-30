'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function GradebookError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Gradebook could not load" />
}
