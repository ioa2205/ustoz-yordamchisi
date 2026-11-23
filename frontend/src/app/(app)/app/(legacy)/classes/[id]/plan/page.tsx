import { ClassPlan } from '@/features/classrooms/ClassPlan'

export const dynamic = 'force-dynamic'

export default async function ClassroomPlanPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ClassPlan classroomId={id} />
}