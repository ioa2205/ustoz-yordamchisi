import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { parseShelfQuery, searchParamsFromRecord } from '@/surfaces/library/library-model'
import { LibraryView } from '@/surfaces/library/LibraryView'

const LIBRARY_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.library', 'content.common'] as const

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
    <ClientMessages only={LIBRARY_MESSAGES}>
      <Suspense
        fallback={
          <div className="yd-page-state">
            <PageSkeleton label="Loading" />
          </div>
        }
      >
        <LibraryView initialQuery={initialQuery} />
      </Suspense>
    </ClientMessages>
  )
}
