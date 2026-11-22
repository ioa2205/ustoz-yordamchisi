import type { ReactNode } from 'react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { HeadlineWords, Icon, Spark } from './kit'
import { EveningLight } from './SunLight'

type Action = { href: string; label: string }

/**
 * The last section of a page: the same wall in evening light, a final call to
 * action on the left and a quiet product object on the right (`card`).
 * `title` is plain text; it ends in the amber dot, so a trailing full stop is
 * dropped.
 */
export function Closing({
  title,
  body,
  primary,
  secondary,
  note,
  card,
}: {
  title: string
  body: string
  primary: Action
  secondary: Action
  note?: string
  card: ReactNode
}) {
  return (
    <section className="lp-close" id="start" aria-labelledby="lp-end-t">
      <EveningLight />
      <div className="lp-frame lp-split">
        <div>
          <h2 className="lp-h2" id="lp-end-t">
            <HeadlineWords text={title.trim().replace(/[.!。]+$/, '')} />
          </h2>
          <p className="lp-lede">{body}</p>
          <div className="lp-actions">
            <Link href={primary.href} className="lp-btn lp-btn-ink">
              {primary.label}
            </Link>
            <Link href={secondary.href} className="lp-btn lp-btn-soft">
              {secondary.label}
              <Icon name="arrow" className="lp-arr" />
            </Link>
          </div>
          {note ? <p className="lp-fine">{note}</p> : null}
        </div>
        {card}
      </div>
    </section>
  )
}

/** A form-shaped card (decorative) that ends in an ink button. */
export function FormCard({
  title,
  fields,
  button,
  spark = false,
}: {
  title: string
  fields: { label: string; value: ReactNode; className?: string }[]
  button: string
  spark?: boolean
}) {
  return (
    <div className="lp-newl" aria-hidden="true">
      <p className="lp-newl-t">{title}</p>
      {fields.map((field) => (
        <div className="lp-field" key={field.label}>
          <span>{field.label}</span>
          <div className={field.className}>{field.value}</div>
        </div>
      ))}
      <span className="lp-btn lp-btn-ink">
        {spark ? <Spark /> : null}
        {button}
      </span>
    </div>
  )
}

/** The standard closing: prepare your first lesson. */
export async function LessonClosing() {
  const t = await getTranslations('landing')
  const site = await getTranslations('site')
  return (
    <Closing
      title={t('closing.title')}
      body={t('closing.body')}
      primary={{ href: '/register', label: site('closing.primary') }}
      secondary={{ href: '/pricing', label: site('closing.pricing') }}
      note={site('closing.note')}
      card={
        <FormCard
          title={t('closing.card')}
          button={t('closing.draft')}
          spark
          fields={[
            {
              label: t('closing.classLabel'),
              value: (
                <>
                  {site('home.register.title')}
                  <Icon name="chev" className="lp-field-chev" />
                </>
              ),
            },
            {
              label: t('closing.topicLabel'),
              value: (
                <span>
                  {t('plan.title')}
                  <span className="lp-caret" />
                </span>
              ),
            },
            { label: t('closing.lengthLabel'), value: t('closing.length'), className: 'lp-num' },
          ]}
        />
      }
    />
  )
}
