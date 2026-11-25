import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { auth } from '@/lib/auth'
import { ProfileView } from '@/surfaces/settings/ProfileView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.settings.sections')
  return { title: t('profile') }
}

export default async function ProfilePage() {
  const session = await auth()
  return <ProfileView initialName={session?.user.fullName ?? session?.user.name ?? ''} />
}
