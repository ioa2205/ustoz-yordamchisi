import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { QuizDocView } from '@/surfaces/docs/quiz/QuizDocView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.kit.kinds')
  return { title: t('quiz') }
}

export default async function QuizDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <QuizDocView quizId={id} />
}
