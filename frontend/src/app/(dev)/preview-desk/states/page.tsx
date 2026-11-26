import '@/styles/desk-states.css'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { PageSkeleton } from '@/components/desk'
import { NotFoundContent } from '@/components/errors/NotFoundContent'
import { PreviewFrame } from '../PreviewFrame'
import { ErrorPreview } from './ErrorPreview'

export default async function StatesPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const t = await getTranslations('app.states')

  if (state === 'root-not-found' || state === 'error') {
    return (
      <div className="yd yd-solo">
        <main>
          {state === 'error' ? <ErrorPreview /> : <NotFoundContent />}
        </main>
      </div>
    )
  }

  return (
    <PreviewFrame>
      <div className="yd-page-state">
        {state === 'loading' ? (
          <>
            <h1 className="yd-sr">{t('loading')}</h1>
            <PageSkeleton label={t('loading')} />
          </>
        ) : (
          <NotFoundContent insideApp />
        )}
      </div>
    </PreviewFrame>
  )
}
