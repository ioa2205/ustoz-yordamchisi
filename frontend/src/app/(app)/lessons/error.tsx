'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function LessonsError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Lessons could not load" />
}
