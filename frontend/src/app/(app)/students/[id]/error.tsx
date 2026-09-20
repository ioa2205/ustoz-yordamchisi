'use client'

import { PageError } from '@/components/app-shell/PageError'

export default function StudentError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <PageError {...props} />
}
