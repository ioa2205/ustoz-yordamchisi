import { notFound } from 'next/navigation'
import type { ClassesPreviewState } from '@/surfaces/classes/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { ClassesPreview } from './ClassesPreview'

const STATES: readonly ClassesPreviewState[] = ['default', 'empty', 'archived']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Classes index (`/app/classes`).
 * `?state=` takes `default`, `empty`, or `archived`.
 */
export default async function ClassesPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/classes">
      <ClassesPreview state={current} />
    </PreviewFrame>
  )
}
