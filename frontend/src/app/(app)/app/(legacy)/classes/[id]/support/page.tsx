import { InterventionBoard } from '@/features/interventions/InterventionBoard'

export const dynamic = 'force-dynamic'

export default async function ClassroomInterventionsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <InterventionBoard classroomId={id} />
}
