import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { PageContainer, PageHeader } from '@app/ui'
import { Reveal } from '@/lib/motion'
import { SettingsNav } from '@/components/settings/SettingsNav'

/**
 * The shared frame for every settings sub-page: an editorial masthead, then a
 * two-column body — a sticky section rail on desktop, stacked on mobile (the rail
 * collapses to a scrollable pill row above the content). Each sub-page renders
 * its own section header + cards into the content column via `SettingsPageShell`.
 */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('settings')

  return (
    <PageContainer className="gap-8">
      <Reveal>
        <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('subtitle')} />
      </Reveal>
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <SettingsNav />
        <div className="min-w-0">{children}</div>
      </div>
    </PageContainer>
  )
}
