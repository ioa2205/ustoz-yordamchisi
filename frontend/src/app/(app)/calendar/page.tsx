import { getTranslations } from 'next-intl/server'
import { PageHeader } from '@app/ui'
import { CalendarBoard } from '@/features/calendar/CalendarBoard'

export default async function CalendarPage() {
  const t = await getTranslations('calendar')
  return (
    <div>
      <div className="px-page-x pb-1 pt-page-y">
        <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      </div>
      <CalendarBoard />
    </div>
  )
}
