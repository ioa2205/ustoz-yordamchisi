import { AttendanceBoard } from '@/features/attendance/AttendanceBoard'

export const dynamic = 'force-dynamic'

export default async function ClassroomAttendancePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <AttendanceBoard classroomId={id} />
}
