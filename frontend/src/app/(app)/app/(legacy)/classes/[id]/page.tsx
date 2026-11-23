import { ClassroomOverview } from '@/features/classrooms/ClassroomOverview'

export const dynamic = 'force-dynamic'

export default async function ClassroomOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ClassroomOverview classroomId={id} />
}
