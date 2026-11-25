import { notFound } from 'next/navigation'
import type { RecapPreviewState } from '@/surfaces/live/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { RecapPreview } from './RecapPreview'

const STATES: readonly RecapPreviewState[] = ['default', 'pending', 'no-class']

export const metadata = { robots: { index: false, follow: false } }

/** Fixture preview of the recap. `?state=` takes `default`, `pending` or `no-class`. */
export default async function RecapPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/live/preview-session">
      <RecapPreview state={current} />
    </PreviewFrame>
  )
}
