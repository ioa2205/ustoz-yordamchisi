import { notFound } from 'next/navigation'
import type { TodayPreviewState } from '@/surfaces/today/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { TodayPreview } from './TodayPreview'

const STATES: readonly TodayPreviewState[] = ['default', 'evening', 'first-run', 'loading']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Today surface (`/app`).
 * `?state=` takes `default`, `evening`, `first-run` or `loading`.
 */
export default async function TodayPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app">
      <TodayPreview state={current} />
    </PreviewFrame>
  )
}
