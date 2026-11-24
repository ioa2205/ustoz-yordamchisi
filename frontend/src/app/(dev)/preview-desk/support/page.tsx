import { notFound } from 'next/navigation'
import type { SupportPreviewState } from '@/surfaces/support/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { SupportPreview } from './SupportPreview'

const STATES: readonly SupportPreviewState[] = ['default', 'empty']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Class Support tab (`/app/classes/[id]/support`).
 * `?state=` takes `default` or `empty`.
 */
export default async function SupportPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/classes/cls-9a/support">
      <SupportPreview state={current} />
    </PreviewFrame>
  )
}
