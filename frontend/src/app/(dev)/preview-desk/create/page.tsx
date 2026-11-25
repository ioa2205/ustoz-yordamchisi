import { notFound } from 'next/navigation'
import type { CreatePreviewState } from '@/surfaces/create/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { CreatePreview } from './CreatePreview'

const STATES: readonly CreatePreviewState[] = [
  'empty',
  'prefilled',
  'blank-kind',
  'drafting',
  'done',
  'failed',
]

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of Create (`/app/create`).
 * `?state=` takes `empty`, `prefilled`, `blank-kind`, `drafting`, `done`, or `failed`.
 */
export default async function CreatePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'empty'

  return (
    <PreviewFrame key={current} activePath="/app/create">
      <CreatePreview state={current} />
    </PreviewFrame>
  )
}
