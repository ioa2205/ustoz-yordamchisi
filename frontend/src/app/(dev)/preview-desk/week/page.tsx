import { notFound } from 'next/navigation'
import type { WeekPreviewState } from '@/surfaces/week/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { WeekPreview } from './WeekPreview'

const STATES: readonly WeekPreviewState[] = [
  'week',
  'day',
  'month',
  'list',
  'empty',
  'setup',
  'slot',
]

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Week surface (`/app/week`).
 * `?state=` takes `week`, `day`, `month`, `list`, `empty`, `setup`, or `slot`.
 */
export default async function WeekPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'week'

  return (
    <PreviewFrame key={current} activePath="/app/week">
      <WeekPreview state={current} />
    </PreviewFrame>
  )
}
