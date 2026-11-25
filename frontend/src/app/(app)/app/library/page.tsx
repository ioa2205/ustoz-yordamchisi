import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk'
import { parseShelfQuery, searchParamsFromRecord } from '@/surfaces/library/library-model'
import { LibraryView } from '@/surfaces/library/LibraryView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.shell.nav')
  return { title: t('library') }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function LibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const initialQuery = parseShelfQuery(searchParamsFromRecord(sp))

  return (
    <Suspense
      fallback={
        <div className="yd-page-state">
          <PageSkeleton label="Loading" />
        </div>
      }
    >
      <LibraryView initialQuery={initialQuery} />
    </Suspense>
  )
}
