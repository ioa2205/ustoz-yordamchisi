import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { SlidesDocView } from '@/surfaces/docs/slides/SlidesDocView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.kit.kinds')
  return { title: t('slides') }
}

export default async function PresentationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <SlidesDocView presentationId={id} />
}
