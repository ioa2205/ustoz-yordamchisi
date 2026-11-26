'use client'

import '@/styles/desk-states.css'
import { Card } from '@/components/desk/Card'
import { RouteError } from '@/components/errors/RouteError'

export default function SettingsError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <Card>
      <RouteError {...props} titleAs="h2" />
    </Card>
  )
}
