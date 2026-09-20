import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import { Eyebrow, Headline, Section, Wrap } from './primitives'

/**
 * Shared shell for the two legal pages. They have the same shape — an opening,
 * a dated note, and a run of short sections — so they share one component and
 * differ only in which subtree of `site.legal` they read.
 */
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
      <Section tight className="uy-page-head" labelledBy="legal-title">
        <Wrap narrow>
          <Reveal className="uy-head">
            <Eyebrow>{t('eyebrow')}</Eyebrow>
            <Headline id="legal-title" level={1} lead={t('lead')} tail={t('tail')} display />
            <p className="uy-lede">{t('body')}</p>
            <p className="uy-small">
              {tl('updated')}: {tl('updatedValue')}
            </p>
          </Reveal>
        </Wrap>
      </Section>

      <Section tight>
        <Wrap narrow>
          <div className="uy-prose">
            {sections.map((section, index) => (
              <Reveal key={section} delay={index * 40}>
                <h2>{t(`sections.${section}.title`)}</h2>
                <p>{t(`sections.${section}.body`)}</p>
              </Reveal>
            ))}
          </div>
        </Wrap>
      </Section>
    </>
  )
}
