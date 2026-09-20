import { getTranslations } from 'next-intl/server'
import { Faq, type FaqEntry } from './Faq'
import { Reveal } from './Reveal'
import { CtaLink, Eyebrow, Headline, Section, TextLink, Wrap } from './primitives'

/**
 * Sections that repeat across pages. Keeping them here means the closing
 * invitation, the trust strip and the FAQ read identically everywhere and only
 * have to be corrected once.
 */

/** Three plain claims, on a hairline rule, directly under the hero. */
export async function TrustStrip() {
  const t = await getTranslations('site.trust')
  const items = ['editable', 'ownership', 'languages'] as const

  return (
    <Wrap>
      <ul className="uy-strip">
        {items.map((item, index) => (
          <Reveal as="li" key={item} delay={index * 70}>
            {t(item)}
          </Reveal>
        ))}
      </ul>
    </Wrap>
  )
}

/**
 * Closing invitation. `variant` picks which second action makes sense for the
 * page you are on — a teacher reading pricing should be pointed at schools, a
 * school reading /for-schools should be pointed at the form.
 */
export async function ClosingCta({
  variant = 'schools',
}: {
  variant?: 'schools' | 'contact' | 'pricing'
}) {
  const t = await getTranslations('site.closing')
  return (
    <section className="uya-sky uya-final-cta" aria-labelledby="closing-title" data-variant={variant}>
      <Wrap>
        <Reveal className="uy-closing">
          <h2 id="closing-title">{t('lead')} {t('tail')}</h2>
          <p>{t('body')}</p>
          <div>
            <CtaLink href="/register" arrow={false}>
              {t('primary')}
            </CtaLink>
          </div>
          <small>{t('note')}</small>
        </Reveal>
      </Wrap>
    </section>
  )
}

/** FAQ block with the heading beside the questions, as in the concept. */
export async function FaqSection({
  namespace,
  keys,
  showContactLink = true,
}: {
  namespace: string
  keys: readonly string[]
  showContactLink?: boolean | undefined
}) {
  const t = await getTranslations(namespace)
  const tc = await getTranslations('site.faq')
  const items: FaqEntry[] = keys.map((key) => ({
    q: t(`items.${key}.q`),
    a: t(`items.${key}.a`),
  }))

  return (
    <Section id="faq" labelledBy="faq-title">
      <Wrap>
        <div className="uy-split uy-faq-split">
          <Reveal className="uy-split-copy">
            <Headline id="faq-title" lead={t('lead')} tail={t('tail')} />
            <p className="uy-body uy-measure-tight">
              {tc('body')}{' '}
              {showContactLink ? (
                <a className="uy-a" href="/contact">
                  {tc('contactLink')}
                </a>
              ) : null}
            </p>
          </Reveal>
          <Reveal delay={80}>
            <Faq items={items} />
          </Reveal>
        </div>
      </Wrap>
    </Section>
  )
}

/**
 * Page opening used by every page except the home page: eyebrow, two-tone
 * headline, and a lede in the opposite column so the top of a sub-page has the
 * same weight as the home hero without repeating it.
 */
export function PageHeader({
  eyebrow,
  lead,
  tail,
  body,
  labelledBy = 'page-title',
  children,
}: {
  eyebrow: string
  lead: string
  tail?: string | undefined
  body?: string | undefined
  labelledBy?: string | undefined
  children?: React.ReactNode
}) {
  return (
    <Section tight className="uy-page-head" labelledBy={labelledBy}>
      <Wrap>
        <div className="uy-lead">
          <Reveal className="uy-lead-copy">
            <Eyebrow>{eyebrow}</Eyebrow>
            <Headline id={labelledBy} level={1} lead={lead} tail={tail} display />
          </Reveal>
          {body || children ? (
            <Reveal className="uy-lead-aside" delay={90}>
              {body ? <p className="uy-lede">{body}</p> : null}
              {children}
            </Reveal>
          ) : null}
        </div>
      </Wrap>
    </Section>
  )
}
