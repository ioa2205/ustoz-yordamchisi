import { notFound } from 'next/navigation'
import type { JournalPreviewState } from '@/surfaces/journal/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { JournalPreview } from './JournalPreview'

const STATES: readonly JournalPreviewState[] = [
  'attendance',
  'attendance-done',
  'marks',
  'marks-phone',
  'empty',
]

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Class Journal tab (`/app/classes/[id]/journal`).
 * `?state=` takes `attendance`, `attendance-done`, `marks`, `marks-phone`, or `empty`.
 */
export default async function JournalPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'attendance'

  return (
    <PreviewFrame key={current} activePath="/app/classes/cls-9a/journal">
      <JournalPreview state={current} />
    </PreviewFrame>
  )
}
