import { LegacyIsland } from '@/components/desk-shell/legacy/LegacyFrame'
import { ClassJournal } from '@/features/classrooms/ClassJournal'

export const dynamic = 'force-dynamic'

export default async function ClassJournalPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <LegacyIsland>
      <ClassJournal classroomId={id} />
    </LegacyIsland>
  )
}
