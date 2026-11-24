import { notFound } from 'next/navigation'
import type { AssistantPreviewState } from '@/components/desk-shell/assistant/fixtures'
import { AssistantPreview } from './AssistantPreview'

const STATES: readonly AssistantPreviewState[] = [
  'empty',
  'chat',
  'lesson',
  'proposal',
  'failed',
]

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the Assistant drawer.
 * `?state=` takes `empty`, `chat`, `lesson`, `proposal` or `failed`.
 */
export default async function AssistantPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'empty'

  return <AssistantPreview key={current} state={current} />
}
