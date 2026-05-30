import { RosterView } from '@/features/students/RosterView'

export const dynamic = 'force-dynamic'

export default async function ClassroomRosterPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <RosterView classroomId={id} />
}
