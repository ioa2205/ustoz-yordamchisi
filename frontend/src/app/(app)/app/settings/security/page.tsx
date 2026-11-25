import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { SecurityView } from '@/surfaces/settings/SecurityView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.settings.sections')
  return { title: t('security') }
}

export default function SecurityPage() {
  return <SecurityView />
}
