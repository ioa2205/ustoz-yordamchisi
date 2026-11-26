import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { HandoutDocView } from '@/surfaces/docs/handout/HandoutDocView'

const DOC_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.docs', 'app.library', 'content'] as const

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.kit.kinds')
  return { title: t('handout') }
}

export default async function HandoutDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <ClientMessages only={DOC_MESSAGES}>
      <HandoutDocView resourceId={id} />
    </ClientMessages>
  )
}
