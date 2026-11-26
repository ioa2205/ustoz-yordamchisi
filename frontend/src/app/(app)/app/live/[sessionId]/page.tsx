import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { RecapView } from '@/surfaces/live/RecapView'

const LIVE_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.live', 'scribe'] as const

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.live')
  return { title: t('recapPageTitle') }
}

export default async function LiveRecapPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = await params
  return (
    <ClientMessages only={LIVE_MESSAGES}>
      <Suspense
        fallback={
          <div className="yd-page-state">
            <PageSkeleton label="Loading" />
          </div>
        }
      >
        <RecapView sessionId={sessionId} />
      </Suspense>
    </ClientMessages>
  )
}
