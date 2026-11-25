import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { NotificationsView } from '@/surfaces/settings/NotificationsView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.settings.sections')
  return { title: t('notifications') }
}

export default function NotificationsPage() {
  return <NotificationsView />
}
