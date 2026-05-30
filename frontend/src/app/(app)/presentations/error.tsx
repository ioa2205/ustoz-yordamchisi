'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function PresentationsError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Presentations could not load" />
}
