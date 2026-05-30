import { SyllabusTree } from '@/features/syllabus/SyllabusTree'

export const dynamic = 'force-dynamic'

export default async function ClassroomSyllabusPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <SyllabusTree classroomId={id} />
}
