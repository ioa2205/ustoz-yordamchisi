import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { starPath } from './girih'

/**
 * The movements of the marketing pages (doc S9).
 *
 * Every one is a server component and every one ships visible: nothing starts
 * at `opacity: 0`, nothing waits on a scroll observer. Panels tessellate — they
 * touch edge to edge and tone alone separates them — so no section here draws a
 * border, a rule, or a card.
 */

/* ---------------------------------------------------------------------------
   Shared page opening for the sub-pages. Same pishtaq as the home Portal, at
   a smaller scale, so every page is entered through the same arch.
   --------------------------------------------------------------------------- */
export function PageOpening({
  lead,
  tail,
  body,
}: {
  lead: string
  tail: string
  body: string
}) {
  return (
    <section className="bg-[hsl(var(--lapis))]">
      <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-28">
        <h1 className="display-lg max-w-[20ch] text-balance text-[hsl(var(--on-lapis))]">
          {lead}
        </h1>
        <p className="inscription mt-6 max-w-[28ch] text-[hsl(var(--gold-lit))]">{tail}</p>
        <span aria-hidden className="mt-10 block h-px w-24 bg-[hsl(var(--gold))]" />
        <p className="prose-measure mt-10 max-w-[54ch] text-lg text-[hsl(var(--on-lapis-dim))]">
          {body}
        </p>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   The second shift — the problem, in hours rather than statistics.
   --------------------------------------------------------------------------- */
export async function SecondShift() {
  const t = await getTranslations('lapis')
  const items = ['one', 'two', 'three'] as const

  return (
    <section className="bg-[hsl(var(--plane-2))] py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="label text-[hsl(var(--mark))]">{t('home.shift.kicker')}</p>
        <h2 className="display-lg mt-5 max-w-[16ch] text-[hsl(var(--ink-hi))]">
          {t('home.shift.heading')}
        </h2>
        <p className="prose-measure mt-8 max-w-[52ch] text-lg text-[hsl(var(--ink-mid))]">
          {t('home.shift.body')}
        </p>

        <ul className="mt-16 grid gap-px sm:grid-cols-3">
          {items.map((key, i) => (
            <li
              key={key}
              className={
                i % 2 === 0
                  ? 'bg-[hsl(var(--plane-1))] p-8 sm:p-10'
                  : 'bg-[hsl(var(--plane-3))] p-8 sm:p-10'
              }
            >
              <p className="data text-[hsl(var(--mark))]">
                {t(`home.shift.items.${key}.time`)}
              </p>
              <p className="mt-5 text-lg leading-relaxed text-[hsl(var(--ink-hi))]">
                {t(`home.shift.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   The instruments — eight capabilities, tessellated.
   --------------------------------------------------------------------------- */
const INSTRUMENTS = [
  'plans',
  'quizzes',
  'slides',
  'marking',
  'grades',
  'attendance',
  'parents',
  'week',
] as const

export async function Instruments() {
  const t = await getTranslations('lapis')

  return (
    <section className="bg-[hsl(var(--ground))] py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="label text-[hsl(var(--mark))]">{t('home.instruments.kicker')}</p>
        <h2 className="display-lg mt-5 max-w-[18ch] text-[hsl(var(--ink-hi))]">
          {t('home.instruments.heading')}
        </h2>
      </div>

      {/* Tessellation: no gutters, no borders. Tone is the boundary. */}
      <ul className="mx-auto mt-16 grid max-w-6xl sm:grid-cols-2 lg:grid-cols-4">
        {INSTRUMENTS.map((key, i) => {
          const row = Math.floor(i / 4)
          const checker = (i + row) % 2 === 0
          return (
            <li
              key={key}
              className={
                checker
                  ? 'bg-[hsl(var(--plane-1))] p-8 sm:p-9'
                  : 'bg-[hsl(var(--plane-2))] p-8 sm:p-9'
              }
            >
              <svg viewBox="-14 -14 28 28" className="size-4" aria-hidden focusable="false">
                <path d={starPath(0, 0, 13)} fill="hsl(var(--mark))" />
              </svg>
              <h3 className="mt-6 text-base font-semibold text-[hsl(var(--ink-hi))]">
                {t(`home.instruments.items.${key}.name`)}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[hsl(var(--ink-mid))]">
                {t(`home.instruments.items.${key}.text`)}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   A Tuesday — this genuinely IS a sequence, so the time spine carries real
   information rather than decorating the section (doc S13).
   --------------------------------------------------------------------------- */
const STEPS = ['one', 'two', 'three', 'four', 'five', 'six'] as const

export async function Tuesday() {
  const t = await getTranslations('lapis')

  return (
    <section className="bg-[hsl(var(--plane-2))] py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="label text-[hsl(var(--mark))]">{t('home.tuesday.kicker')}</p>
        <h2 className="display-lg mt-5 max-w-[18ch] text-[hsl(var(--ink-hi))]">
          {t('home.tuesday.heading')}
        </h2>

        <ol className="mt-16 max-w-3xl">
          {STEPS.map((key, i) => {
            const last = i === STEPS.length - 1
            return (
              <li
                key={key}
                className={
                  last
                    ? 'flex gap-8 bg-[hsl(var(--lapis))] px-6 py-8 sm:gap-12 sm:px-10'
                    : 'flex gap-8 px-6 py-7 sm:gap-12 sm:px-10'
                }
              >
                <span
                  className={
                    last
                      ? 'data shrink-0 pt-1 text-[hsl(var(--gold))]'
                      : 'data shrink-0 pt-1 text-[hsl(var(--mark))]'
                  }
                >
                  {t(`home.tuesday.steps.${key}.time`)}
                </span>
                <span
                  className={
                    last
                      ? 'display-md text-[hsl(var(--on-lapis))]'
                      : 'text-lg leading-relaxed text-[hsl(var(--ink-hi))]'
                  }
                >
                  {t(`home.tuesday.steps.${key}.text`)}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   In three alphabets — the specimen IS the argument. The same question, in the
   three scripts an Uzbek classroom actually uses.
   --------------------------------------------------------------------------- */
const SPECIMENS = [
  { script: 'O‘zbekcha · Lotin', text: 'Fotosintez qanday ishlaydi?' },
  { script: 'Ўзбекча · Кирилл', text: 'Фотосинтез қандай ишлайди?' },
  { script: 'Русский', text: 'Как работает фотосинтез?' },
]

export async function ThreeAlphabets() {
  const t = await getTranslations('lapis')

  return (
    <section className="bg-[hsl(var(--ground))] py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="label text-[hsl(var(--mark))]">{t('home.alphabets.kicker')}</p>
        <h2 className="display-lg mt-5 max-w-[20ch] text-[hsl(var(--ink-hi))]">
          {t('home.alphabets.heading')}
        </h2>
        <p className="prose-measure mt-8 max-w-[56ch] text-lg text-[hsl(var(--ink-mid))]">
          {t('home.alphabets.body')}
        </p>
      </div>

      <ul className="mx-auto mt-16 grid max-w-6xl md:grid-cols-3">
        {SPECIMENS.map((s, i) => (
          <li
            key={s.script}
            className={
              i % 2 === 0
                ? 'bg-[hsl(var(--plane-1))] px-8 py-12 sm:px-10'
                : 'bg-[hsl(var(--plane-2))] px-8 py-12 sm:px-10'
            }
          >
            <p className="label text-[hsl(var(--mark))]">{s.script}</p>
            <p className="display-md mt-6 text-[hsl(var(--ink-hi))]">{s.text}</p>
          </li>
        ))}
      </ul>

      <div className="mx-auto mt-10 max-w-6xl px-5 sm:px-8">
        <p className="label text-[hsl(var(--turq))]">{t('home.alphabets.note')}</p>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   The inscription — the thesis, stated once, in the ancestral voice.
   Inscription use 2 of 3 on the home page (doc S5.1).
   --------------------------------------------------------------------------- */
export async function TheInscription() {
  const t = await getTranslations('lapis')

  return (
    <section className="bg-[hsl(var(--lapis))] py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <figure className="max-w-[52ch]">
          <blockquote className="inscription gold-leaf">
            “{t('home.inscription.quote')}”
          </blockquote>
          <figcaption className="label mt-8 text-[hsl(var(--on-lapis-dim))]">
            {t('home.inscription.cite')}
          </figcaption>
        </figure>
        <p className="prose-measure mt-14 max-w-[54ch] text-lg text-[hsl(var(--on-lapis))]">
          {t('home.inscription.body')}
        </p>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   For schools and regions — the institutional track. Present and serious,
   deliberately quiet, because the page leads for the teacher.
   --------------------------------------------------------------------------- */
export async function ForSchools() {
  const t = await getTranslations('lapis')

  return (
    <section className="bg-[hsl(var(--plane-3))] py-24 sm:py-28">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="label text-[hsl(var(--mark))]">{t('home.schools.kicker')}</p>
          <h2 className="display-md mt-5 max-w-[22ch] text-[hsl(var(--ink-hi))]">
            {t('home.schools.heading')}
          </h2>
          <p className="prose-measure mt-7 max-w-[56ch] text-[hsl(var(--ink-mid))]">
            {t('home.schools.body')}
          </p>
        </div>
        <Link
          href="/contact"
          className="shrink-0 text-sm font-semibold text-[hsl(var(--ink-hi))] underline decoration-[hsl(var(--mark))] decoration-2 underline-offset-[6px] transition-colors duration-150 hover:text-[hsl(var(--mark))]"
        >
          {t('home.schools.cta')}
        </Link>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
   Enter — the invitation. The portal closing behind you.
   --------------------------------------------------------------------------- */
export async function Enter() {
  const t = await getTranslations('lapis')

  return (
    <section className="bg-[hsl(var(--lapis))] py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="display-lg max-w-[16ch] text-[hsl(var(--on-lapis))]">
          {t('home.enter.heading')}
        </h2>
        <p className="prose-measure mt-8 max-w-[46ch] text-lg text-[hsl(var(--on-lapis-dim))]">
          {t('home.enter.body')}
        </p>
        <div className="mt-12 flex flex-wrap items-center gap-x-9 gap-y-5">
          <Link
            href="/register"
            className="gold-leaf-surface px-8 py-4 text-sm font-semibold tracking-wide"
          >
            {t('home.enter.cta')}
          </Link>
          <Link
            href="/pricing"
            className="text-sm font-semibold text-[hsl(var(--on-lapis))] underline decoration-[hsl(var(--gold))] decoration-2 underline-offset-[6px] transition-colors duration-150 hover:text-[hsl(var(--gold-lit))]"
          >
            {t('home.enter.secondary')}
          </Link>
        </div>
      </div>
    </section>
  )
}
