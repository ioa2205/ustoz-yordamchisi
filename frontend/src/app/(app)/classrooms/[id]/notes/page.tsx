import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

/** Notes live on each pupil's profile now; old links land on the class. */
export default async function ClassroomNotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/classrooms/${id}`)
}
