import { RecapView } from '@/features/live-class/RecapView'

export const dynamic = 'force-dynamic'

export default async function LiveRecapPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = await params
  return <RecapView sessionId={sessionId} />
}