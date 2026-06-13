import { getTranslations } from 'next-intl/server'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '@/features/admin/components/AdminPageHeader'
import { OverviewCards } from '@/features/admin/overview/OverviewCards'
import { AnomaliesFeed } from '@/features/admin/overview/AnomaliesFeed'
import { TrendsChart } from '@/features/admin/overview/TrendsChart'
import { RecentAdminActivity } from '@/features/admin/overview/RecentAdminActivity'

export default async function AdminOverviewPage() {
  const t = await getTranslations('admin')
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader
          eyebrow={t('navGroups.overview')}
          title={t('overview.title')}
          description={t('overview.subtitle')}
        />
      </Reveal>

      <Reveal delay={0.05}>
        <OverviewCards />
      </Reveal>

      <Reveal delay={0.1} className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TrendsChart />
        </div>
        <AnomaliesFeed />
      </Reveal>

      <Reveal delay={0.15}>
        <RecentAdminActivity />
      </Reveal>
    </div>
  )
}
