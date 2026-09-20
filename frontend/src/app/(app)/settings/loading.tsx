import { useTranslations } from 'next-intl'
import { PageSkeleton } from '@/components/ua/states'

/** Between Settings sections: the head and section list stay, the section waits. */
export default function Loading() {
  const t = useTranslations('common')
  return <PageSkeleton label={t('loading')} head={false} />
}
