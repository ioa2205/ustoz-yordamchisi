import { notFound } from 'next/navigation'
import type { PlanPreviewState } from '@/surfaces/plan/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { PlanPreview } from './PlanPreview'

const STATES: readonly PlanPreviewState[] = ['default', 'empty']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Class Plan tab (`/app/classes/[id]/plan`).
 * `?state=` takes `default` or `empty`.
 */
export default async function PlanPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/classes/cls-9a/plan">
      <PlanPreview state={current} />
    </PreviewFrame>
  )
}
