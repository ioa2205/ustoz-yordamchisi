import { useTranslations } from 'next-intl'
import { PageSkeleton } from '@/components/desk/Loading'

/** Shown in the shell the moment a page is opened, until it is ready. */
export default function Loading() {
  const t = useTranslations('app.states')
  return (
    <div className="yd-page-state">
      <h1 className="yd-sr">{t('loading')}</h1>
      <PageSkeleton label={t('loading')} />
    </div>
  )
}
