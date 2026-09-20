import { LessonWizard } from '@/features/lessons/LessonWizard'

export const dynamic = 'force-dynamic'

/** Links may prefill the form — e.g. "Prepare the lesson" on Today passes the
 *  lesson's topic and class so the teacher starts from what is on the calendar. */
export default async function NewLessonPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; subject?: string; classroomId?: string; grade?: string }>
}) {
  const params = await searchParams
  const clip = (value: string | undefined) => (value ? value.slice(0, 200) : undefined)
  return (
    <LessonWizard
      initial={{
        topic: clip(params.topic),
        subject: clip(params.subject),
        classroomId: clip(params.classroomId),
        grade: clip(params.grade),
      }}
    />
  )
}
