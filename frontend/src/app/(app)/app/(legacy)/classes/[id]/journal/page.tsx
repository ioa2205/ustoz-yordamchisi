import { ClassJournal } from '@/features/classrooms/ClassJournal'

export const dynamic = 'force-dynamic'

export default async function ClassroomJournalPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ClassJournal classroomId={id} />
}