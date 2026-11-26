import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { LiveView } from '@/surfaces/live/LiveView'

const LIVE_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.live', 'scribe'] as const

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.live')
  return { title: t('pageTitle') }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const first = (value: string | string[] | undefined): string | null => {
  const picked = Array.isArray(value) ? value[0] : value
  return picked ? picked : null
}

export default async function LivePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  return (
    <ClientMessages only={LIVE_MESSAGES}>
      <Suspense
        fallback={
          <div className="yd-page-state">
            <PageSkeleton label="Loading" />
          </div>
        }
      >
        <LiveView lesson={first(sp.lesson)} event={first(sp.event)} classroomId={first(sp.classroomId)} />
      </Suspense>
    </ClientMessages>
  )
}
