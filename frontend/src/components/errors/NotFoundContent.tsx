import { useTranslations } from 'next-intl'
import { LogoMark } from '@/components/brand/LogoMark'
import { LinkButton } from '@/components/desk/Button'
import { Card } from '@/components/desk/Card'
import { PageHead } from '@/components/desk/PageHead'
import { routes } from '@/lib/routes'

export function NotFoundContent({ insideApp = false }: { insideApp?: boolean }) {
  const t = useTranslations(insideApp ? 'app.states.appNotFound' : 'app.states.rootNotFound')

  const content = (
    <>
      {!insideApp ? <LogoMark size={48} /> : null}
      <PageHead title={t('title')} soft={t('soft')} />
      <div className="yd-route-actions">
        {insideApp ? (
          <LinkButton href={routes.today()} tone="primary">{t('today')}</LinkButton>
        ) : (
          <>
            <LinkButton href="/" tone="primary">{t('home')}</LinkButton>
            <LinkButton href={routes.today()} tone="quiet">{t('openApp')}</LinkButton>
          </>
        )}
      </div>
    </>
  )

  return insideApp
    ? <Card className="yd-route-message">{content}</Card>
    : <div className="yd-route-message">{content}</div>
}
