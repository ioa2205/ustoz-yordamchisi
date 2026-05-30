'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function QuizzesError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Quizzes could not load" />
}
