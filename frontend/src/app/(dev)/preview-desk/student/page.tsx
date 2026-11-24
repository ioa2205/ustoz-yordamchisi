import { notFound } from 'next/navigation'
import type { StudentProfilePreviewState } from '@/surfaces/students/profile/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { StudentProfilePreview } from './StudentProfilePreview'

const STATES: readonly StudentProfilePreviewState[] = ['default', 'empty']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Student profile page (`/app/students/[id]`).
 * `?state=` takes `default` or `empty`.
 */
export default async function StudentProfilePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/classes/cls-9a/students">
      <StudentProfilePreview state={current} />
    </PreviewFrame>
  )
}
