import { useTranslations } from 'next-intl'
import { PageSkeleton } from '@/components/ua/states'

/** Shown in the shell the moment a page is opened, until it is ready. */
export default function Loading() {
  const t = useTranslations('common')
  return <PageSkeleton label={t('loading')} />
}
