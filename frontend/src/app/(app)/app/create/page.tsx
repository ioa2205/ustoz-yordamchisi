import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk'
import { parseCreateSearchParams } from '@/surfaces/create/create-request'
import { CreateView } from '@/surfaces/create/CreateView'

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
    <Suspense
      fallback={
        <div className="yd-page-state">
          <PageSkeleton label="Loading" />
        </div>
      }
    >
      <CreateView initial={initial} />
    </Suspense>
  )
}
