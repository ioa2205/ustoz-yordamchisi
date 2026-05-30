import type { ReactNode } from 'react'
import { ClassroomWorkspace } from '@/features/classrooms/ClassroomWorkspace'

export const dynamic = 'force-dynamic'

export default async function ClassroomLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ClassroomWorkspace classroomId={id}>{children}</ClassroomWorkspace>
}
