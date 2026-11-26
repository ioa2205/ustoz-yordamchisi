import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { ClassesView } from '@/surfaces/classes/ClassesView'

const CLASSES_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.classes'] as const

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.shell.nav')
  return { title: t('classes') }
}

type SearchParams = Promise<{ archived?: string | string[] }>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function ClassesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const raw = firstParam(sp.archived)
  const initialArchived = raw === '1' || raw === 'true'

  return (
    <ClientMessages only={CLASSES_MESSAGES}>
      <Suspense fallback={<div className="yd-page-state"><PageSkeleton label="Loading" /></div>}>
        <ClassesView initialArchived={initialArchived} />
      </Suspense>
    </ClientMessages>
  )
}
