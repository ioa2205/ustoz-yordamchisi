import { useTranslations } from 'next-intl'
import { Card, Skeleton } from '@/components/desk'

export function SettingsSkeleton() {
  const t = useTranslations('app.states')
  return (
    <Card className="yd-settings-card" role="status" aria-label={t('loading')}>
      <div className="yd-settings-identity" aria-hidden="true">
        <Skeleton width={46} height={46} radius="50%" />
        <div className="yd-settings-skel-text">
          <Skeleton width={146} height={18} />
          <Skeleton width={104} height={12} />
        </div>
      </div>
      <div className="yd-settings-form-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <div className="yd-settings-skel-text" key={index}>
            <Skeleton width={104} height={12} />
            <Skeleton width="100%" height={44} radius={12} />
          </div>
        ))}
        <Skeleton className="yd-settings-span" width="100%" height={92} radius={12} />
      </div>
    </Card>
  )
}
