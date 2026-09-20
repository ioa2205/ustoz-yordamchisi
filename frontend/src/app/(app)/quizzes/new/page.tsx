import { QuizWizard } from '@/features/quizzes/QuizWizard'

export const dynamic = 'force-dynamic'

/** Links may prefill the form (the lesson editor passes its topic and class). */
export default async function NewPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; subject?: string; grade?: string }>
}) {
  const params = await searchParams
  const clip = (value: string | undefined) => (value ? value.slice(0, 200) : undefined)
  return <QuizWizard initial={{ topic: clip(params.topic), subject: clip(params.subject), grade: clip(params.grade) }} />
}
