import { AssignmentsTable } from '@/features/assignments/AssignmentsTable'

export const dynamic = 'force-dynamic'

export default async function ClassroomAssignmentsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <AssignmentsTable classroomId={id} />
}
