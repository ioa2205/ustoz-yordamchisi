import { auth } from '@/lib/auth'
import { ProfileSettingsForm } from '@/components/settings/ProfileSettingsForm'

export default async function ProfileSettingsPage() {
  const session = await auth()
  const name = session?.user.fullName ?? session?.user.name ?? ''
  return <ProfileSettingsForm initialName={name} />
}
