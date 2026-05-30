'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function ClassroomsError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Classrooms could not load" />
}
