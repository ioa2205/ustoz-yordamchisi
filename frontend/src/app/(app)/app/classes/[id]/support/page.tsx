import { LegacyIsland } from '@/components/desk-shell/legacy/LegacyFrame'
import { InterventionBoard } from '@/features/interventions/InterventionBoard'

export const dynamic = 'force-dynamic'

export default async function ClassSupportPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <LegacyIsland>
      <InterventionBoard classroomId={id} />
    </LegacyIsland>
  )
}
