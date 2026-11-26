import '@/styles/desk-settings.css'
import type { ReactNode } from 'react'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { SettingsFrame } from '@/surfaces/settings/SettingsFrame'

const SETTINGS_MESSAGES = [
  ...SURFACE_BASE_MESSAGES,
  'app.settings',
  'app.account',
  'app.notifications',
  'app.create',
  'auth',
] as const

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages only={SETTINGS_MESSAGES}>
      <SettingsFrame>{children}</SettingsFrame>
    </ClientMessages>
  )
}
