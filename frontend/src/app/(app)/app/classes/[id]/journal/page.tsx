import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import type { JournalView as JournalMode } from '@/lib/routes'
import { JournalView } from '@/surfaces/journal/JournalView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.classes.tabs')
  return { title: t('journal') }
}

type SearchParams = Promise<{
  view?: string | string[]
  date?: string | string[]
}>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function ClassJournalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: SearchParams
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const rawView = firstParam(sp.view)
  const initialView: JournalMode = rawView === 'marks' ? 'marks' : 'attendance'
  const initialDate = firstParam(sp.date)?.trim() || undefined

  return (
    <Suspense fallback={<PageSkeleton head={false} label="Loading" />}>
      <JournalView
        classroomId={id}
        initialView={initialView}
        initialDate={initialDate}
      />
    </Suspense>
  )
}
