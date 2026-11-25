import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { LessonDocView } from '@/surfaces/docs/lesson/LessonDocView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.kit.kinds')
  return { title: t('lesson') }
}

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LessonDocView lessonId={id} />
}
