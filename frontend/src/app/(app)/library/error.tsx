'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function LibraryError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Library could not load" />
}
