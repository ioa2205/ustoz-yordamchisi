import { useTranslations } from 'next-intl'
import { PageSkeleton } from '@/components/desk/Loading'

export default function ClassLoading() {
  const t = useTranslations('app.states')
  return (
    <div className="yd-class-loading">
      <PageSkeleton label={t('loading')} />
    </div>
  )
}
