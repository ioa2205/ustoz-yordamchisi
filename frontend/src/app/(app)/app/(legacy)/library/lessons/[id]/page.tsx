import { LessonEditor } from '@/features/lessons/LessonEditor'

export const dynamic = 'force-dynamic'

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LessonEditor lessonId={id} />
}
