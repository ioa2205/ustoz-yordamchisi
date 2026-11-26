import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { StudentsView } from '@/surfaces/students/StudentsView'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.classes.tabs')
  return { title: t('students') }
}

type SearchParams = Promise<{ student?: string | string[] }>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function ClassStudentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: SearchParams
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const rawStudent = firstParam(sp.student)?.trim() || undefined

  return (
    <Suspense fallback={<PageSkeleton head={false} label="Loading" />}>
      <StudentsView classroomId={id} initialStudentId={rawStudent} />
    </Suspense>
  )
}
