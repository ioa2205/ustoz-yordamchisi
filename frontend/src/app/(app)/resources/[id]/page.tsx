import { ResourceEditor } from '@/features/resources/ResourceEditor'

export const dynamic = 'force-dynamic'

export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ResourceEditor resourceId={id} />
}
