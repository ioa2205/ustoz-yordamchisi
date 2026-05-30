import { GradebookGrid } from '@/features/grades/GradebookGrid'

export const dynamic = 'force-dynamic'

export default async function ClassroomGradebookPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <GradebookGrid classroomId={id} />
}
