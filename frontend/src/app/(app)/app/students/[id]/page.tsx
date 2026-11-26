import { Suspense } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk/Loading'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { StudentProfileView } from '@/surfaces/students/profile/StudentProfileView'

const STUDENT_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.students', 'app.classes', 'app.support'] as const

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.students.profile')
  return { title: t('pageTitle') }
}

type SearchParams = Promise<{
  classroomId?: string | string[]
}>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function StudentProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: SearchParams
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const classroomId = firstParam(sp.classroomId)?.trim() || undefined

  return (
    <ClientMessages only={STUDENT_MESSAGES}>
      <Suspense fallback={<PageSkeleton label="Loading" />}>
        <StudentProfileView studentId={id} classroomId={classroomId} />
      </Suspense>
    </ClientMessages>
  )
}
