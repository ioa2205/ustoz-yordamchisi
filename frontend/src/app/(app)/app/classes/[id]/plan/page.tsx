import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { PlanView } from '@/surfaces/plan/PlanView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.classes.tabs')
  return { title: t('plan') }
}

type SearchParams = Promise<{
  topic?: string | string[]
}>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function ClassPlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: SearchParams
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const initialTopicId = firstParam(sp.topic)?.trim() || undefined

  return (
    <Suspense fallback={<PageSkeleton head={false} label="Loading" />}>
      <PlanView classroomId={id} initialTopicId={initialTopicId} />
    </Suspense>
  )
}
