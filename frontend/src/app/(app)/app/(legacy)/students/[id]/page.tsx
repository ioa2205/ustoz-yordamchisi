import { StudentProfile } from '@/features/students/StudentProfile'

export const dynamic = 'force-dynamic'

export default async function StudentProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ classroomId?: string }>
}) {
  const { id } = await params
  const { classroomId } = await searchParams
  return <StudentProfile studentId={id} classroomId={classroomId} />
}
