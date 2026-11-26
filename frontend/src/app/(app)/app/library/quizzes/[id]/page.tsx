import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { QuizDocView } from '@/surfaces/docs/quiz/QuizDocView'

const DOC_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.docs', 'app.library', 'content'] as const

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
  return (
    <ClientMessages only={DOC_MESSAGES}>
      <QuizDocView quizId={id} />
    </ClientMessages>
  )
}
