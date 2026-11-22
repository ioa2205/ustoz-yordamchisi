'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { HeadlineWords, Icon, Logo, Spark, type IconName } from '@/components/landing/kit'
import { LangSwitch } from '@/components/landing/LandingHeader'
import { EveningLight, HourLight, MorningLight } from '@/components/landing/SunLight'

export type WallLight = 'morning' | 'noon' | 'evening'

export interface AccountWall {
  /** Two-tone statement: `lead` is the grey half, `tail` the claim. */
  lead: string
  tail: string
  body?: string | undefined
  /** Short reassurances under the statement (sign-up). */
  points?: readonly string[] | undefined
  note?: string | undefined
  /** `spark` marks a note about the assistant; everything else is an icon. */
  noteIcon?: IconName | 'spark' | undefined
  /** The product objects that stand on the wall. */
  scene: ReactNode
  light?: WallLight | undefined
}

/** A light of the given hour. `id` keeps two copies' SVG defs apart. */
export function WallLightOf({ light, id }: { light: WallLight; id: string }) {
  if (light === 'evening') return <EveningLight id={id} />
  if (light === 'noon') return <HourLight hour="noon" id={id} />
  return <MorningLight id={id} />
}

/**
 * A title that ends on the brand's amber dot instead of a full stop, as the
 * landing headlines do. Questions keep their question mark.
 */
export function AccountTitle({ lead, text }: { lead?: string | undefined; text: string }) {
  const trimmed = text.trim()
  const asks = /[?!]$/.test(trimmed)
  const body = asks ? trimmed : trimmed.replace(/[.。]+$/, '')
  return (
    <>
      {lead ? (
        <>
          <span className="lp-soft">{lead}</span>{' '}
        </>
      ) : null}
      {asks ? body : <HeadlineWords text={body} />}
    </>
  )
}

/**
 * The account flow's frame, in the landing's "Yorug‘" language: the form on
 * white paper on the left, and on the right the same shaded wall as the home
 * hero, lit by window light, with the product's own objects standing on it.
 *
 * Below 960px the wall becomes a band behind the header and the title, and the
 * form rises over it on a white sheet, so a phone still opens onto the light.
 */
export function AccountShell({
  wall,
  kicker,
  title,
  titleLead,
  subtitle,
  back,
  mark,
  wide,
  children,
}: {
  wall: AccountWall
  kicker: string
  title: string
  titleLead?: string | undefined
  subtitle?: ReactNode | undefined
  /** A step back inside the flow (e.g. to sign in). The logo already leads home. */
  back?: { href: string; label: string } | undefined
  /** An outcome sign above the title: sent, done, or a link that broke. */
  mark?: { icon: IconName; tone: 'ok' | 'bad' } | undefined
  wide?: boolean | undefined
  children: ReactNode
}) {
  const light = wall.light ?? 'morning'
  return (
    <AccountFrame
      light={light}
      wallNode={<Wall wall={wall} light={light} />}
      head={
        <>
          {back ? (
            <Link href={back.href} className="ac-back">
              <Icon name="back" />
              {back.label}
            </Link>
          ) : null}
          {mark ? (
            <span className="ac-mark" data-tone={mark.tone} aria-hidden="true">
              <Icon name={mark.icon} />
            </span>
          ) : null}
          <span className="lp-kick">{kicker}</span>
          <h1 className="ac-title">
            <AccountTitle lead={titleLead} text={title} />
          </h1>
          {subtitle ? <p className="ac-sub">{subtitle}</p> : null}
        </>
      }
      wide={wide}
    >
      {children}
    </AccountFrame>
  )
}

/**
 * The bare frame: header, the white column with its head and body, the foot,
 * and whatever stands on the wall. Onboarding uses it directly with its own
 * header actions and a wall of its own.
 */
export function AccountFrame({
  light,
  wallNode,
  head,
  actions,
  wide,
  children,
}: {
  light: WallLight
  wallNode: ReactNode
  head: ReactNode
  /** Extra controls before the language switch (onboarding's "Skip"). */
  actions?: ReactNode | undefined
  wide?: boolean | undefined
  children: ReactNode
}) {
  const t = useTranslations('site')
  const auth = useTranslations('auth')
  return (
    <div className="ac" data-light={light}>
      <a href="#main" className="lp-skip">
        {t('skipToContent')}
      </a>
      <div className="ac-side">
        <div className="ac-band" aria-hidden="true">
          <WallLightOf light={light} id={`${light}-band`} />
        </div>
        <header className="ac-top">
          <Logo />
          <div className="ac-top-end">
            {actions}
            <LangSwitch className="ac-lang-top" />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="ac-main">
          <div className={wide ? 'ac-col ac-col-wide' : 'ac-col'}>
            <div className="ac-head">{head}</div>
            <div className="ac-body">{children}</div>
          </div>
        </main>
        <footer className="ac-foot">
          <span>
            © {new Date().getFullYear()} {t('brand')}
          </span>
          <nav aria-label={t('footer.groups.legal')}>
            <Link href="/privacy">{t('footer.links.privacy')}</Link>
            <Link href="/terms">{t('footer.links.terms')}</Link>
            <Link href="/contact">{auth('help')}</Link>
          </nav>
          <LangSwitch className="ac-lang-foot" />
        </footer>
      </div>
      {wallNode}
    </div>
  )
}

function Wall({ wall, light }: { wall: AccountWall; light: WallLight }) {
  return (
    <WallPanel
      light={light}
      say={
        <>
          <p className="ac-statement">
            <span className="lp-soft">{wall.lead}</span> {wall.tail}
          </p>
          {wall.body ? <p className="ac-say-body">{wall.body}</p> : null}
          {wall.points?.length ? (
            <ul className="ac-points">
              {wall.points.map((point) => (
                <li key={point}>
                  <Icon name="check" />
                  {point}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      }
      scene={wall.scene}
      note={
        wall.note ? (
          <>
            {wall.noteIcon === 'spark' ? <Spark /> : <Icon name={wall.noteIcon ?? 'lock'} />}
            {wall.note}
          </>
        ) : null
      }
    />
  )
}

/** The lit wall itself: words at the top, objects in the middle, a note below. */
export function WallPanel({
  light,
  say,
  scene,
  note,
}: {
  light: WallLight
  say?: ReactNode
  scene: ReactNode
  note?: ReactNode
}) {
  return (
    <aside className="ac-wall">
      <div className="ac-wall-in">
        <WallLightOf light={light} id={`${light}-wall`} />
        {say ? <div className="ac-say">{say}</div> : null}
        <div className="ac-scene">{scene}</div>
        {note ? <p className="ac-note-wall">{note}</p> : null}
      </div>
    </aside>
  )
}
