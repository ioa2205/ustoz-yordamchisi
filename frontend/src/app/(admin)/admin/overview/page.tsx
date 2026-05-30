import { getTranslations } from 'next-intl/server'
import { OverviewCards } from '@/features/admin/overview/OverviewCards'
import { AnomaliesFeed } from '@/features/admin/overview/AnomaliesFeed'
import { TrendsChart } from '@/features/admin/overview/TrendsChart'
import { RecentAdminActivity } from '@/features/admin/overview/RecentAdminActivity'

export default async function AdminOverviewPage() {
  const t = await getTranslations('admin')
  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t('overview.title')}</h1>

      <OverviewCards />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TrendsChart />
        </div>
        <AnomaliesFeed />
      </div>

      <RecentAdminActivity />
    </div>
  )
}
