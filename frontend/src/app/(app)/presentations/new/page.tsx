import { PresentationWizard } from '@/features/presentations/PresentationWizard'

export const dynamic = 'force-dynamic'

/** Links may prefill the form (the lesson editor passes its topic and class). */
export default async function NewPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; subject?: string; grade?: string }>
}) {
  const params = await searchParams
  const clip = (value: string | undefined) => (value ? value.slice(0, 200) : undefined)
  return <PresentationWizard initial={{ topic: clip(params.topic), subject: clip(params.subject), grade: clip(params.grade) }} />
}
