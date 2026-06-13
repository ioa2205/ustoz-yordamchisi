import { Suspense } from 'react'
import { CrossGradebook } from '@/features/grades/CrossGradebook'

export const dynamic = 'force-dynamic'

export default function GradebookPage() {
  return (
    <Suspense>
      <CrossGradebook />
    </Suspense>
  )
}
