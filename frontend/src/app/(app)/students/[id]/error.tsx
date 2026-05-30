'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function StudentError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Student could not load" />
}
