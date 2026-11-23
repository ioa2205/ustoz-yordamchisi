import { notFound } from 'next/navigation'
import type { StudentsPreviewState } from '@/surfaces/students/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { StudentsPreview } from './StudentsPreview'

const STATES: readonly StudentsPreviewState[] = ['default', 'drawer', 'empty']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Class Students tab (`/app/classes/[id]/students`).
 * `?state=` takes `default`, `drawer`, or `empty`.
 */
export default async function StudentsPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/classes/cls-9a/students">
      <StudentsPreview state={current} />
    </PreviewFrame>
  )
}
