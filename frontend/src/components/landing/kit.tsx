import { Fragment, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { cx } from '@/lib/cx'

/** Inline CSS custom properties (`style={vars({ '--i': 2 })}`). */
export const vars = (v: Record<string, string | number>) => v as CSSProperties

/** The brand mark, drawn inline so it stays crisp at any size. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="lp-logo-mark">
      <rect width="64" height="64" rx="16" fill="#0a1a30" />
      <path
        d="M19 19V34C19 42 24 47 32 47S45 42 45 34V19"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="45" cy="19" r="6" fill="#ffaa24" />
    </svg>
  )
}

export function Logo() {
  return (
    <Link href="/" className="lp-logo" aria-label="Ustoz-Yordamchisi">
      <LogoMark />
      <span className="lp-logo-word">Ustoz-Yordamchisi</span>
    </Link>
  )
}

/** 16px stroke icons. One path each; the stroke styling lives on `.lp-ic`. */
export const ICONS = {
  check: 'M3.4 8.5 6.5 11.5 12.6 4.8',
  arrow: 'M3 8h9.6M8.6 4l4 4-4 4',
  users:
    'M6 7.4a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6ZM1.8 13.2c.5-2.2 2.1-3.4 4.2-3.4s3.7 1.2 4.2 3.4M10.9 3a2.2 2.2 0 0 1 0 4.3M12.3 9.8c1.1.5 1.8 1.6 2 3.2',
  book: 'M2.5 3.6c2-.8 3.8-.8 5.5.4 1.7-1.2 3.5-1.2 5.5-.4v8.8c-2-.8-3.8-.8-5.5.4-1.7-1.2-3.5-1.2-5.5-.4ZM8 4v8.8',
  flag: 'M3.5 14V2.8M3.5 3h8.2l-1.6 3 1.6 3H3.5',
  note: 'M4 2.5h8v11H4zM6.2 6h3.6M6.2 8.6h3.6M6.2 11.2h2',
  edit: 'M10.6 2.9l2.5 2.5-7.6 7.6H2.9v-2.5Z',
  shield: 'M8 1.8 2.8 3.8v4c0 3.2 2.1 5.4 5.2 6.4 3.1-1 5.2-3.2 5.2-6.4v-4ZM5.7 8l1.6 1.6 3-3.1',
  globe:
    'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM2.2 8h11.6M8 2.1c1.7 1.7 2.5 3.6 2.5 5.9S9.7 12.2 8 13.9C6.3 12.2 5.5 10.3 5.5 8S6.3 3.8 8 2.1Z',
  lock: 'M5 7V5.4a3 3 0 0 1 6 0V7M3.8 7h8.4v6.4H3.8z',
  layers: 'M8 2.4 2.5 5.2 8 8l5.5-2.8ZM2.5 8.2 8 11l5.5-2.8M2.5 11.2 8 14l5.5-2.8',
  school: 'M2 6.2 8 3l6 3.2-6 3.2ZM4.6 7.6v3.2c1 .9 2.1 1.4 3.4 1.4s2.4-.5 3.4-1.4V7.6',
  chev: 'M4.5 6.5 8 10l3.5-3.5',
  plus: 'M8 3.2v9.6M3.2 8h9.6',
  send: 'M8 13V3.4M4 7.2 8 3.2l4 4',
  redo: 'M12.6 7.6A4.7 4.7 0 1 1 11 4.2M12.8 2.6v3.2H9.6',
  mail: 'M2.4 4h11.2v8.4H2.4zM2.8 4.6 8 8.8l5.2-4.2',
  download: 'M8 2.6v7.6M4.8 7.2 8 10.4l3.2-3.2M3 13.2h10',
  calendar: 'M2.6 3.8h10.8v9.4H2.6zM2.6 6.6h10.8M5.4 2.4v2.6M10.6 2.4v2.6',
  search: 'M7.2 12a4.8 4.8 0 1 0 0-9.6 4.8 4.8 0 0 0 0 9.6ZM10.7 10.7l2.9 2.9',
  chart: 'M2.6 13.4h10.8M4.4 11V8.2M7.2 11V4.6M10 11V6.6M12.8 11V3',
  clock: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM8 4.8V8l2.2 1.4',
  tag: 'M2.6 2.6h5.2l5.6 5.6-5.2 5.2-5.6-5.6ZM5.4 5.4h.01',
  back: 'M13 8H3.4M7.4 4l-4 4 4 4',
  eye: 'M1.6 8S4 3.6 8 3.6 14.4 8 14.4 8 12 12.4 8 12.4 1.6 8 1.6 8ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  eyeOff:
    'M6.4 3.8A6.5 6.5 0 0 1 8 3.6c4 0 6.4 4.4 6.4 4.4a11 11 0 0 1-1.7 2.2M9.6 9.3a2 2 0 0 1-2.9-2.9M4.2 5C2.5 6.2 1.6 8 1.6 8S4 12.4 8 12.4c1.2 0 2.2-.3 3.1-.8M2.4 2.4l11.2 11.2',
  alert: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM8 5v3.6M8 11h.01',
  info: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM8 7.4V11M8 5h.01',
  key: 'M5.6 12.4a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7.8 7.3 13 2.6M11 4.4l1.6 1.6M9.4 5.9l1.2 1.2',
  sun: 'M8 10.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6ZM8 1.6v1.2M8 13.2v1.2M1.6 8h1.2M13.2 8h1.2M3.5 3.5l.8.8M11.7 11.7l.8.8M3.5 12.5l.8-.8M11.7 4.3l.8-.8',
  moon: 'M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z',
  monitor: 'M2.2 3h11.6v7.8H2.2zM5.6 13.6h4.8M8 10.8v2.8',
  phone: 'M5 1.8h6v12.4H5zM7.4 12h1.2',
  laptop: 'M3.4 3.6h9.2v6.6H3.4zM1.6 12.4h12.8',
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={cx('lp-ic', className)} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d={ICONS[name]} />
    </svg>
  )
}

/** The amber dot: the assistant's mark. Used only where the assistant did something. */
export function Spark({ className }: { className?: string }) {
  return <span className={cx('lp-spark', className)} aria-hidden="true" />
}

/** `t.rich` tag map: `<soft>…</soft>` is the grey half of a two-tone headline. */
export const soft = {
  soft: (chunks: ReactNode) => <span className="lp-soft">{chunks}</span>,
}

/**
 * A headline split into words (so the hero can raise them one by one) that ends
 * in the amber dot instead of a full stop. The last word and the dot never wrap
 * apart; screen readers still get a real ".".
 */
export function HeadlineWords({ text }: { text: string }) {
  const words = text.trim().split(/\s+/)
  const last = words.length - 1
  return (
    <>
      {words.map((word, i) =>
        i < last ? (
          <Fragment key={i}>
            <span className="lp-w" style={vars({ '--i': i })}>
              {word}
            </span>{' '}
          </Fragment>
        ) : (
          <span key={i} className="lp-nowrap">
            <span className="lp-w" style={vars({ '--i': i })}>
              {word}
            </span>
            <span className="lp-dot" style={vars({ '--n': words.length })} aria-hidden="true" />
            <span className="lp-sr">.</span>
          </span>
        ),
      )}
    </>
  )
}

const TONES = ['lp-a2', 'lp-a1', 'lp-a3', 'lp-a4', 'lp-a5', 'lp-a2']

/** Student avatars ("6 need another example"). Initials come from `landing.faces`. */
export function Faces({ initials }: { initials: string }) {
  return (
    <span className="lp-faces" aria-hidden="true">
      {initials.split(' ').map((letters, i) => (
        <span key={i} className={cx('lp-av', TONES[i % TONES.length])}>
          {letters}
        </span>
      ))}
    </span>
  )
}
