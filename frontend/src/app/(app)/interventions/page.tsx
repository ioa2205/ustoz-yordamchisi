import { Suspense } from 'react'
import { CrossInterventions } from '@/features/interventions/CrossInterventions'

export const dynamic = 'force-dynamic'

export default function InterventionsPage() {
  return (
    <Suspense>
      <CrossInterventions />
    </Suspense>
  )
}
