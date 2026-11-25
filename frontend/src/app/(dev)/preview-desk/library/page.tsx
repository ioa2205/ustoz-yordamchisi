import { notFound } from 'next/navigation'
import type { LibraryPreviewState } from '@/surfaces/library/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { LibraryPreview } from './LibraryPreview'

const STATES: readonly LibraryPreviewState[] = [
  'default',
  'filtered',
  'empty',
  'no-matches',
  'loading',
]

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Library shelf (`/app/library`).
 * `?state=` takes `default`, `filtered`, `empty`, `no-matches`, or `loading`.
 */
export default async function LibraryPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/library">
      <LibraryPreview state={current} />
    </PreviewFrame>
  )
}
