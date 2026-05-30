import { QuizEditor } from '@/features/quizzes/QuizEditor'

export const dynamic = 'force-dynamic'

export default async function QuizDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <QuizEditor quizId={id} />
}
