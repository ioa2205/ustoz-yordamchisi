'use client'

import { RouteError } from '@/components/errors/RouteError'

export default function DashboardError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <RouteError {...props} title="Dashboard could not load" />
}
