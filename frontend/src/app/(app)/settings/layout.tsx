import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { PageHead } from '@/components/ua/PageHead'
import { SettingsNav } from '@/components/settings/SettingsNav'

/**
 * Every settings section shares this frame: the page head, the section list
 * (beside the content on a desk, above it on a phone), then the section's
 * own sheets.
 */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('settings')

  return (
    <div className="ua-page">
      <PageHead eyebrow={t('eyebrow')} title={t('title')} sub={t('subtitle')} />
      <div className="ua-settings">
        <SettingsNav />
        <div className="ua-settings-body">{children}</div>
      </div>
    </div>
  )
}
