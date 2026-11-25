import { notFound } from 'next/navigation'
import type { DocPreviewKind, DocPreviewState } from '@/surfaces/docs/fixtures'
import { PreviewFrame } from '../PreviewFrame'
import { DocPreview } from './DocPreview'

const KINDS: readonly DocPreviewKind[] = ['lesson', 'slides', 'quiz', 'handout']
const STATES: readonly DocPreviewState[] = ['default', 'saving', 'draft', 'error']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the four document editors (`/app/library/{lessons,slides,quizzes,handouts}/[id]`).
 * `?kind=` takes `lesson`, `slides`, `quiz`, or `handout`.
 * `?state=` takes `default`, `saving`, `draft`, or `error`.
 */
export default async function DocPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { kind, state } = await searchParams
  const currentKind = KINDS.find((item) => item === kind) ?? 'lesson'
  const currentState = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={`${currentKind}-${currentState}`} activePath="/app/library">
      <DocPreview kind={currentKind} state={currentState} />
    </PreviewFrame>
  )
}
