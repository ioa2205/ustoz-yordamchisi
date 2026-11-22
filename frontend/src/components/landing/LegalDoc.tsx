import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Icon } from './kit'
import { PageHead, TwoTone } from './PageHead'
import { LegalToc } from './LegalToc'

/** Privacy and terms: a calm white page, numbered sections, a following contents list. */
export async function LegalDoc({
  doc,
  sections,
}: {
  doc: 'privacy' | 'terms'
  sections: readonly string[]
}) {
  const t = await getTranslations(`site.legal.${doc}`)
  const legal = await getTranslations('site.legal')
  const p = await getTranslations('landing.pages.legal')
  const links = await getTranslations('site.footer.links')
  const other = doc === 'privacy' ? 'terms' : 'privacy'
  const items = sections.map((key) => ({ id: `lp-l-${key}`, title: t(`sections.${key}.title`) }))

  return (
    <>
      <PageHead
        id="lp-pg-t"
        plain
        eyebrow={t('eyebrow')}
        title={<TwoTone lead={t('lead')} tail={t('tail')} />}
        body={t('body')}
        note={
          <p className="lp-early">
            <span className="lp-chip lp-c-white">
              <Icon name="clock" />
              {legal('updated')}: {legal('updatedValue')}
            </span>
          </p>
        }
      />
      <div className="lp-legal">
        <div className="lp-frame lp-legal-in">
          <LegalToc label={p('toc')} items={items} />
          <div className="lp-prose">
            {sections.map((key, i) => (
              <section key={key} id={`lp-l-${key}`} aria-labelledby={`lp-l-${key}-t`}>
                <span className="lp-prose-n lp-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h2 id={`lp-l-${key}-t`}>{t(`sections.${key}.title`)}</h2>
                <p>{t(`sections.${key}.body`)}</p>
              </section>
            ))}
            <Link href={`/${other}`} className="lp-also">
              <span>
                <small>{p('also')}</small>
                <b>{links(other)}</b>
              </span>
              <Icon name="arrow" className="lp-arr" />
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
