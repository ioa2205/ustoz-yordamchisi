import { notFound } from 'next/navigation'
import type { LivePreviewState } from '@/surfaces/live/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { LivePreview } from './LivePreview'

const STATES: readonly LivePreviewState[] = ['pick', 'recording', 'paused', 'processing']

export const metadata = { robots: { index: false, follow: false } }

/** Fixture preview of the live lesson. `?state=` takes `pick`, `recording`, `paused` or `processing`. */
export default async function LivePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'recording'

  return (
    <PreviewFrame key={current} activePath="/app/live">
      <LivePreview state={current} />
    </PreviewFrame>
  )
}
