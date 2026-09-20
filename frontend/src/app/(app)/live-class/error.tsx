'use client'

import { PageError } from '@/components/app-shell/PageError'

export default function LiveClassError(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <PageError {...props} />
}
