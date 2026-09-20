'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'
import { buildField, starPath } from './girih'
import { cx } from '@/lib/cx'

/**
 * THE SIGNATURE MOMENT — "The Pattern Resolves"
 * (project-documentation/design-lapis-and-gold.md S7)
 *
 * A girih field resolves into the teacher's actual week. The strapwork settles,
 * the ten-pointed stars straighten into lesson blocks, and the ornament becomes
 * the instrument. It argues the thesis in one gesture: the beauty and the tool
 * are the same thing, six hundred years apart.
 *
 * Three hard rules, all from the doctrine (S8):
 *
 *  1. The RESOLVED timetable is what renders on the server. Nothing starts at
 *     `opacity: 0`. Without JS — and for crawlers — this is a finished, readable
 *     timetable, not an empty band. The un-resolved pattern state is applied
 *     after mount in `useLayoutEffect`, before paint, so there is no flash.
 *  2. `prefers-reduced-motion` never enters the pattern state at all. It gets
 *     the timetable immediately, with the girih behind it as a static
 *     watermark. No movement whatsoever.
 *  3. It fires once. This is a moment, not a loop.
 */

const COLS = 5
const ROWS = 4
const STAR_R = 46

/** A real teacher week. Uzbek subject names, real lesson times. */
const DAYS = ['Dush', 'Sesh', 'Chor', 'Pay', 'Juma'] as const
const TIMES = ['08:30', '09:20', '10:20', '11:10'] as const

const SUBJECTS: string[][] = [
  ['Algebra', 'Geometriya', 'Algebra', 'Fizika', 'Algebra'],
  ['Biologiya', 'Ona tili', 'Biologiya', 'Kimyo', 'Geometriya'],
  ['Tarix', 'Ingliz tili', 'Adabiyot', 'Ona tili', 'Biologiya'],
  ['Ingliz tili', 'Geografiya', 'Fizika', 'Adabiyot', 'Tarix'],
]

/** Lessons the assistant drafted — the turquoise ones (doc S3.2). */
const GENERATED = new Set(['0-1', '1-3', '2-2', '3-0'])

const field = buildField(COLS, ROWS, STAR_R)

export function PatternResolves({ heading, kicker, caption, note }: {
  heading: string
  kicker: string
  caption: string
  note: string
}) {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })

  // Server and first paint render RESOLVED. Only after mount, and only when
  // motion is allowed, do we drop back to the pattern for the reveal.
  const [phase, setPhase] = useState<'resolved' | 'pattern'>('resolved')
  const [armed, setArmed] = useState(false)

  useLayoutEffect(() => {
    if (reduced) return
    setPhase('pattern')
    setArmed(true)
  }, [reduced])

  useEffect(() => {
    if (!armed || !inView) return
    const t = setTimeout(() => setPhase('resolved'), 220)
    return () => clearTimeout(t)
  }, [armed, inView])

  const isPattern = phase === 'pattern'

  return (
    <section className="bg-[hsl(var(--ground))] py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="label text-[hsl(var(--mark))]">{kicker}</p>
        <h2 className="display-lg mt-5 max-w-[18ch] text-[hsl(var(--ink-hi))]">
          {heading}
        </h2>

        <div ref={ref} className="mt-14">
          {/* Day headers — never animated; they are the frame, not the figure. */}
          <div
            className="grid gap-2 pl-14 sm:pl-20"
            style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
          >
            {DAYS.map((d) => (
              <p
                key={d}
                className="label pb-4 text-[hsl(var(--mark))]"
              >
                {d}
              </p>
            ))}
          </div>

          <div className="flex gap-3 sm:gap-5">
            {/* Time spine */}
            <ul className="flex w-11 shrink-0 flex-col sm:w-16">
              {TIMES.map((t) => (
                <li
                  key={t}
                  className="data flex items-center text-[hsl(var(--ink-low))]"
                  style={{ height: `${100 / ROWS}%` }}
                >
                  {t}
                </li>
              ))}
            </ul>

            <div className="relative min-w-0 flex-1" style={{ aspectRatio: '5 / 3.1' }}>
              {/* The girih field, behind. Static under reduced motion. */}
              <svg
                viewBox={`0 0 ${field.width} ${field.height}`}
                preserveAspectRatio="none"
                aria-hidden
                focusable="false"
                className={cx(
                  'absolute inset-0 size-full',
                  !reduced && 'transition-opacity duration-[1400ms] ease-out',
                )}
                style={{ opacity: isPattern ? 0.9 : 0.08 }}
              >
                <g
                  stroke="hsl(var(--mark))"
                  fill="none"
                  strokeWidth={1.1}
                  strokeLinecap="round"
                >
                  {field.straps.map((s, i) => (
                    <line key={`s${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} opacity={0.45} />
                  ))}
                  {field.stars.map((star, i) => (
                    <path
                      key={`p${i}`}
                      d={starPath(0, 0, star.r)}
                      transform={`translate(${star.cx} ${star.cy}) rotate(${star.rotation})`}
                    />
                  ))}
                </g>
              </svg>

              {/* The week. Real content, positioned in the same percentage
                  space as the lattice, so a cell can travel from its star. */}
              <ul className="absolute inset-0 list-none">
                {SUBJECTS.map((row, r) =>
                  row.map((subject, c) => {
                    const star = field.stars.find((s) => s.row === r && s.col === c)
                    if (!star) return null

                    // Pattern state: sitting on its star, rotated with it, small.
                    const patternLeft = (star.cx / field.width) * 100
                    const patternTop = (star.cy / field.height) * 100
                    // Resolved state: its slot in the week.
                    const slotW = 100 / COLS
                    const slotH = 100 / ROWS
                    const resolvedLeft = c * slotW + slotW / 2
                    const resolvedTop = r * slotH + slotH / 2

                    const generated = GENERATED.has(`${r}-${c}`)
                    // Stagger outward from the centre of the field — a pattern
                    // is drawn from its compass point, not left to right.
                    const dist = Math.hypot(c - (COLS - 1) / 2, r - (ROWS - 1) / 2)

                    return (
                      <li
                        key={`${r}-${c}`}
                        className={cx(
                          'absolute flex flex-col justify-center px-2 sm:px-3',
                          !reduced &&
                            'transition-[left,top,width,height,transform,opacity] ease-[cubic-bezier(0.2,0,0,1)]',
                          generated
                            ? 'bg-[hsl(var(--turq))] text-[hsl(var(--on-lapis))]'
                            : (r + c) % 2 === 0
                              ? 'bg-[hsl(var(--plane-1))] text-[hsl(var(--ink-hi))]'
                              : 'bg-[hsl(var(--plane-2))] text-[hsl(var(--ink-hi))]',
                        )}
                        style={{
                          left: `${isPattern ? patternLeft : resolvedLeft}%`,
                          top: `${isPattern ? patternTop : resolvedTop}%`,
                          width: `${slotW}%`,
                          height: `${slotH}%`,
                          transform: `translate(-50%, -50%) rotate(${
                            isPattern ? star.rotation - 18 : 0
                          }deg) scale(${isPattern ? 0.34 : 1})`,
                          opacity: isPattern ? 0 : 1,
                          transitionDuration: reduced ? '0ms' : '1600ms',
                          transitionDelay: reduced ? '0ms' : `${Math.round(dist * 95)}ms`,
                        }}
                      >
                        <span className="truncate text-[0.6rem] font-semibold leading-tight sm:text-[0.8125rem]">
                          {subject}
                        </span>
                      </li>
                    )
                  }),
                )}
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 pl-14 sm:pl-20">
            <p className="max-w-[46ch] text-sm leading-relaxed text-[hsl(var(--ink-hi))] opacity-75">
              {caption}
            </p>
            <p className="label flex items-center gap-2 text-[hsl(var(--turq))]">
              <svg viewBox="0 0 12 12" className="size-3" aria-hidden focusable="false">
                <path
                  d="M6 0 L7.4 4.6 L12 6 L7.4 7.4 L6 12 L4.6 7.4 L0 6 L4.6 4.6 Z"
                  fill="currentColor"
                />
              </svg>
              {note}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
