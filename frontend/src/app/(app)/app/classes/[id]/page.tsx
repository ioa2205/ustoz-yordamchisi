import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { OverviewView } from '@/surfaces/classes/overview/OverviewView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.classes.tabs')
  return { title: t('overview') }
}

export default async function ClassOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <OverviewView classroomId={id} />
}
