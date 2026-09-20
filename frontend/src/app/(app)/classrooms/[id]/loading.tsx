import { useTranslations } from 'next-intl'
import { PageSkeleton } from '@/components/ua/states'

/** Between a class's tabs: the class head and tabs stay, the tab content waits. */
export default function Loading() {
  const t = useTranslations('common')
  return <PageSkeleton label={t('loading')} head={false} />
}
