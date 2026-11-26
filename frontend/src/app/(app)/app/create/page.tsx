import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { parseCreateSearchParams } from '@/surfaces/create/create-request'
import { CreateView } from '@/surfaces/create/CreateView'

const CREATE_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.create', 'content'] as const

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.create')
  return { title: t('pageTitle') }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function CreatePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const initial = parseCreateSearchParams(sp)

  return (
    <ClientMessages only={CREATE_MESSAGES}>
      <Suspense
        fallback={
          <div className="yd-page-state">
            <PageSkeleton label="Loading" />
          </div>
        }
      >
        <CreateView initial={initial} />
      </Suspense>
    </ClientMessages>
  )
}
