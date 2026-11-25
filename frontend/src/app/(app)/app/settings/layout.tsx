import '@/styles/desk-settings.css'
import type { ReactNode } from 'react'
import { SettingsFrame } from '@/surfaces/settings/SettingsFrame'

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <SettingsFrame>{children}</SettingsFrame>
}
