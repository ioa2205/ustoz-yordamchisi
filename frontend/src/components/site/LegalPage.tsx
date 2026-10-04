import { getTranslations } from 'next-intl/server'
import type { CSSProperties } from 'react'
import { Reveal } from './Reveal'
import { dayTint, PageOpening, Sheet } from './day/kit'

export async function LegalPage({
  doc,
  sections,
}: {
  doc: 'privacy' | 'terms'
  sections: readonly string[]
}) {
  const t = await getTranslations(`site.legal.${doc}`)
  const tl = await getTranslations('site.legal')
  return (
    <>
      <PageOpening
        day={0.3}
        cover={0.18}
        minute={600}
        className="uyd-legal-opening"
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        tail={t('tail')}
        body={t('body')}
        id="legal-title"
      >
        <p className="uyd-fine">
          {tl('updated')}: {tl('updatedValue')}
        </p>
      </PageOpening>
      <div className="uyd-legal-body" style={{ '--uyd-bg': dayTint(0.3) } as CSSProperties}>
        <Sheet variant="solid" className="uy-prose">
          {sections.map((section, i) => (
            <Reveal key={section} delay={i * 40}>
              <h2>{t(`sections.${section}.title`)}</h2>
              <p>{t(`sections.${section}.body`)}</p>
            </Reveal>
          ))}
        </Sheet>
      </div>
    </>
  )
}
