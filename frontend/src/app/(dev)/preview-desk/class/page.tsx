import { notFound } from 'next/navigation'
import type { ClassPreviewState } from '@/surfaces/classes/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { ClassPreview } from './ClassPreview'

const STATES: readonly ClassPreviewState[] = ['default', 'new-class', 'loading']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Class frame + Overview (`/app/classes/[id]`).
 * `?state=` takes `default`, `new-class`, or `loading`.
 */
export default async function ClassPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} activePath="/app/classes/cls-9a">
      <ClassPreview state={current} />
    </PreviewFrame>
  )
}
