import { useTranslations } from 'next-intl'
import { PageSkeleton } from '@/components/desk'

/** Shown in the shell the moment a page is opened, until it is ready. */
export default function Loading() {
  const t = useTranslations('app.states')
  return (
    <div className="yd-page-state">
      <PageSkeleton label={t('loading')} />
    </div>
  )
}
