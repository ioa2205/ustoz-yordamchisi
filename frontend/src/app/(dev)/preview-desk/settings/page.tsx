import '@/styles/desk-settings.css'
import { notFound } from 'next/navigation'
import { routes, type SettingsSection } from '@/lib/routes'
import { SettingsFrame } from '@/surfaces/settings/SettingsFrame'
import { PreviewFrame } from '../PreviewFrame'
import { SettingsPreview } from './SettingsPreview'

const SECTIONS: readonly SettingsSection[] = ['profile', 'preferences', 'notifications', 'security', 'integrations']

export default async function SettingsPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { section } = await searchParams
  const current = SECTIONS.find((item) => item === section) ?? 'profile'

  return (
    <PreviewFrame activePath={routes.settings(current)}>
      <SettingsFrame previewSection={current}>
        <SettingsPreview key={current} section={current} />
      </SettingsFrame>
    </PreviewFrame>
  )
}
