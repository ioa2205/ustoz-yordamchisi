import { getTranslations } from 'next-intl/server'
import { Faq, type FaqEntry } from './Faq'
import { Reveal } from './Reveal'
import { CtaLink, Wrap } from './primitives'
import { DayHeadline, DaySection, Node, Sheet, ThreadLink } from './day/kit'

type Action = { label: string; href: string }
export async function ClosingCta(
  props: {
    lead?: string
    tail?: string
    body?: string
    primary?: Action
    secondary?: Action
    note?: string
    node?: string
    day?: number
    minute?: number
  } = {},
) {
  const t = await getTranslations('site.closing')
  const custom = props.lead !== undefined
  const lead = props.lead ?? t('lead')
  const tail = custom ? props.tail : t('tail')
  const body = custom ? props.body : t('body')
  const primary = props.primary ?? { label: t('primary'), href: '/register' }
  const secondary = custom ? props.secondary : { label: t('schools'), href: '/for-schools' }
  const note = custom ? props.note : t('note')
  return (
    <DaySection
      day={props.day ?? 0.93}
      cover={props.day === 0.95 ? 0.32 : 0.34}
      minute={props.minute ?? 1230}
      className="uyd-cta"
      id="start"
      labelledBy="closing-title"
    >
      <Reveal className="uyd-open">
        <Node state="next" />
        <p className="uyd-eyebrow">{props.node ?? t('node')}</p>
      </Reveal>
      <Reveal delay={100}>
        <DayHeadline id="closing-title" lead={lead} tail={tail} />
      </Reveal>
      {body ? (
        <Reveal delay={180}>
          <p className="uyd-body">{body}</p>
        </Reveal>
      ) : null}
      <Reveal className="uyd-actions" delay={240}>
        <CtaLink href={primary.href} arrow={false}>
          {primary.label}
        </CtaLink>
        {secondary ? <ThreadLink href={secondary.href}>{secondary.label}</ThreadLink> : null}
      </Reveal>
      {note ? (
        <Reveal delay={300}>
          <p className="uyd-fine">{note}</p>
        </Reveal>
      ) : null}
    </DaySection>
  )
}

export async function FaqSection({
  namespace,
  keys,
  showContactLink = true,
}: {
  namespace: string
  keys: readonly string[]
  showContactLink?: boolean
}) {
  const t = await getTranslations(namespace)
  const tc = await getTranslations('site.faq')
  const items: FaqEntry[] = keys.map((key) => ({ q: t(`items.${key}.q`), a: t(`items.${key}.a`) }))
  return (
    <DaySection day={0.8} cover={0.3} minute={1110} id="faq" labelledBy="faq-title">
      <Wrap>
        <div className="uyd-split-grid uyd-faq-split">
          <Reveal>
            <DayHeadline id="faq-title" lead={t('lead')} tail={t('tail')} />
            <p className="uyd-body">
              {tc('body')} {showContactLink ? <a href="/contact">{tc('contactLink')}</a> : null}
            </p>
          </Reveal>
          <Reveal delay={80}>
            <Sheet variant="lamp" className="uyd-product-sheet">
              <Faq items={items} />
            </Sheet>
          </Reveal>
        </div>
      </Wrap>
    </DaySection>
  )
}
