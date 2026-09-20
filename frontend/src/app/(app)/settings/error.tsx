'use client'

import { PageError } from '@/components/app-shell/PageError'

export default function SettingsError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <PageError {...props} />
}
