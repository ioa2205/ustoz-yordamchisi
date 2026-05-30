'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function ResourcesError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Resources could not load" />
}
