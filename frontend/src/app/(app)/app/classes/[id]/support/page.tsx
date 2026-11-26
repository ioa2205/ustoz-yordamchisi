import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { SupportView } from '@/surfaces/support/SupportView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.classes.tabs')
  return { title: t('support') }
}

type SearchParams = Promise<{
  plan?: string | string[]
}>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function ClassSupportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: SearchParams
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const initialPlanId = firstParam(sp.plan)?.trim() || undefined

  return (
    <Suspense fallback={<PageSkeleton head={false} label="Loading" />}>
      <SupportView classroomId={id} initialPlanId={initialPlanId} />
    </Suspense>
  )
}
