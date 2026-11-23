import type { ReactNode } from 'react'
import { ClassFrame } from '@/surfaces/classes/frame/ClassFrame'

export default async function ClassLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>
  children: ReactNode
}) {
  const { id } = await params
  return <ClassFrame classroomId={id}>{children}</ClassFrame>
}
