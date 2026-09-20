import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { UstozMark } from '@/components/brand/UstozMark'

/**
 * Small, presentational building blocks shared by every public page. All of
 * them are server components: the marketing site should ship as little client
 * JavaScript as it can, so only the header, the FAQ and the contact form are
 * interactive.
 */

export function Wrap({
  children,
  narrow,
  className,
}: {
  children: ReactNode
  narrow?: boolean | undefined
  className?: string | undefined
}) {
  return (
    <div
      className={['uy-wrap', narrow ? 'uy-wrap-narrow' : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  )
}

export function Section({
  children,
  id,
  band,
  tight,
  className,
  labelledBy,
}: {
  children: ReactNode
  id?: string | undefined
  band?: boolean | undefined
  tight?: boolean | undefined
  className?: string | undefined
  labelledBy?: string | undefined
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={[
        tight ? 'uy-section-tight' : 'uy-section',
        band ? 'uy-band' : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </section>
  )
}

export function Eyebrow({
  children,
  accent,
  as: Tag = 'p',
}: {
  children: ReactNode
  accent?: boolean | undefined
  as?: 'p' | 'span'
}) {
  return (
    <Tag className={accent ? 'uy-eyebrow uy-eyebrow-accent' : 'uy-eyebrow'}>{children}</Tag>
  )
}

/**
 * The concept's signature headline: a first line in ink and a second line in
 * indigo. `lead` and `tail` stay separate strings so translators control where
 * the colour break falls in each language rather than inheriting Uzbek's.
 */
export function Headline({
  lead,
  tail,
  id,
  level = 2,
  display,
  className,
}: {
  lead: string
  tail?: string | undefined
  id?: string | undefined
  level?: 1 | 2 | 3
  display?: boolean | undefined
  className?: string | undefined
}) {
  const Tag = ({ 1: 'h1', 2: 'h2', 3: 'h3' } as const)[level]
  const size = display ? 'uy-display' : level === 3 ? 'uy-h3' : 'uy-h2'
  return (
    <Tag id={id} className={[size, className ?? ''].filter(Boolean).join(' ')}>
      {lead}
      {tail ? (
        <>
          {' '}
          <span className="uy-said">{tail}</span>
        </>
      ) : null}
    </Tag>
  )
}

export function SectionHead({
  eyebrow,
  lead,
  tail,
  body,
  center,
  id,
  children,
}: {
  eyebrow?: string | undefined
  lead: string
  tail?: string | undefined
  body?: string | undefined
  center?: boolean | undefined
  id?: string | undefined
  children?: ReactNode
}) {
  return (
    <div className={center ? 'uy-head uy-head-center' : 'uy-head'}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <Headline id={id} lead={lead} tail={tail} />
      {body ? <p className="uy-lede uy-measure">{body}</p> : null}
      {children}
    </div>
  )
}

type ButtonTone = 'ink' | 'accent' | 'outline' | 'onband'

export function CtaLink({
  href,
  children,
  tone = 'ink',
  small,
  block,
  arrow = true,
}: {
  href: string
  children: ReactNode
  tone?: ButtonTone
  small?: boolean | undefined
  block?: boolean | undefined
  arrow?: boolean | undefined
}) {
  const tones: Record<ButtonTone, string> = {
    ink: '',
    accent: 'uy-btn-accent',
    outline: 'uy-btn-outline',
    onband: 'uy-btn-onband',
  }
  return (
    <Link
      href={href}
      className={['uy-btn', tones[tone], small ? 'uy-btn-sm' : '', block ? 'uy-btn-block' : '']
        .filter(Boolean)
        .join(' ')}
    >
      {children}
      {arrow ? <ArrowRight size={17} aria-hidden="true" /> : null}
    </Link>
  )
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="uy-link">
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  )
}

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="uy-brand" aria-label="Ustoz-Yordamchisi">
      <UstozMark />
      <span aria-hidden="true">
        <b>ustoz</b>
        <small>yordamchisi</small>
      </span>
    </Link>
  )
}

/** Text-only public wordmark. Account and app surfaces keep the compact mark
 * above; the marketing masthead uses the full, exact public product name. */
export function SiteBrand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="uya-wordmark" aria-label="Ustoz-Yordamchisi">
      Ustoz-Yordamchisi
    </Link>
  )
}

/** Static brand lockup for use inside product mocks (never a link). */
export function BrandMark() {
  return (
    <span className="uy-brand" aria-hidden="true">
      <UstozMark />
      <span>
        <b>ustoz</b>
        <small>yordamchisi</small>
      </span>
    </span>
  )
}
