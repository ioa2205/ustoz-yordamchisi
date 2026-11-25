import { notFound } from 'next/navigation'
import type { RecorderPreviewPhase } from '@/surfaces/live/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { RecorderPreview } from './RecorderPreview'

const PHASES: readonly RecorderPreviewPhase[] = [
  'consent',
  'recording',
  'processing',
  'complete',
  'error',
]

export const metadata = { robots: { index: false, follow: false } }

/** Fixture preview of the recorder dock. `?phase=` takes `consent`, `recording`, `processing`, `complete` or `error`. */
export default async function RecorderPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ phase?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { phase } = await searchParams
  const current = PHASES.find((item) => item === phase) ?? 'recording'

  return (
    <PreviewFrame key={current} activePath="/app">
      <RecorderPreview phase={current} />
    </PreviewFrame>
  )
}
