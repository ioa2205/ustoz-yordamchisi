import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { IntegrationsView } from '@/surfaces/settings/IntegrationsView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.settings.sections')
  return { title: t('integrations') }
}

export default function IntegrationsPage() {
  return <IntegrationsView />
}
