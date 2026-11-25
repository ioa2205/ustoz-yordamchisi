import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PreferencesView } from '@/surfaces/settings/PreferencesView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.settings.sections')
  return { title: t('preferences') }
}

export default function PreferencesPage() {
  return <PreferencesView />
}
