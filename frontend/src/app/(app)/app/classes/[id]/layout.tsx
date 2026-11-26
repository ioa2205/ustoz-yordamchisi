import type { ReactNode } from 'react'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { ClassFrame } from '@/surfaces/classes/frame/ClassFrame'

const CLASS_MESSAGES = [
  ...SURFACE_BASE_MESSAGES,
  'app.classes',
  'app.students',
  'app.journal',
  'app.plan',
  'app.support',
] as const

export default async function ClassLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>
  children: ReactNode
}) {
  const { id } = await params
  return (
    <ClientMessages only={CLASS_MESSAGES}>
      <ClassFrame classroomId={id}>{children}</ClassFrame>
    </ClientMessages>
  )
}
