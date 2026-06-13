import { ArrowRight, Check, Mic } from 'lucide-react'

/**
 * Editorial product artifacts for the marketing home page — rendered as DOM,
 * not raster images, so they stay crisp, weigh ~nothing, and re-theme for
 * light/dark automatically. They are decorative (aria-hidden); the surrounding
 * sections carry the localized, accessible copy.
 *
 * The *product* artifacts (lesson plan, gradebook, scribe) deliberately keep
 * their inner text in Uzbek — they read as real screenshots of the product's
 * primary-market UI regardless of the page's UI locale. Artifacts whose content
 * is conceptual rather than a screenshot (the evening timeline) receive their
 * labels as props so the section can localize them.
 */

const paper =
  'overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]'

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground">
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Lesson plan — the hero signature artifact + product row 1.          */
/* ------------------------------------------------------------------ */

export function LessonPlanArtifact() {
  const objectives = [
    "O'simliklar yorug'likni energiyaga qanday aylantirishini tushuntirish",
    'Xloroplast tuzilishini belgilash',
    "Oddiy yorug'lik tajribasini loyihalash",
  ]
  const flow = [
    { t: '0–10', label: 'Kirish savoli' },
    { t: '10–30', label: 'Amaliy tajriba' },
    { t: '30–45', label: 'Baholash' },
  ]

  return (
    <div className={paper} aria-hidden>
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <Eyebrow>Dars rejasi</Eyebrow>
        <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-medium text-success">
          <Check className="size-3.5" />
          Tayyor
        </span>
      </div>

      <div className="px-6 py-6">
        <h3 className="font-serif text-[1.65rem] leading-tight tracking-tight text-foreground">
          Fotosintez
        </h3>
        <p className="mt-1.5 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
          7-sinf · Biologiya · 45 daqiqa
        </p>

        <div className="mt-6 border-t border-border pt-5">
          <Eyebrow>Maqsadlar</Eyebrow>
          <ol className="mt-3 space-y-2.5">
            {objectives.map((line, i) => (
              <li key={line} className="flex gap-3 text-[0.92rem] leading-snug text-foreground">
                <span className="mt-px font-mono text-[0.7rem] tabular-nums text-primary">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="text-pretty">{line}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
          {flow.map((step) => (
            <div key={step.t} className="bg-card px-3 py-3">
              <p className="font-mono text-[0.62rem] tabular-nums text-primary">{step.t}</p>
              <p className="mt-1 text-[0.72rem] leading-tight text-muted-foreground">{step.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {['Slaydlar', 'Test', 'Tarqatma'].map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-border px-3 py-1 text-[0.72rem] font-medium text-foreground"
            >
              {chip}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Gradebook — product row 2.                                          */
/* ------------------------------------------------------------------ */

export function GradebookArtifact() {
  const rows = [
    { name: 'Aziza K.', score: 92, tone: 'text-success' },
    { name: 'Bobur R.', score: 84, tone: 'text-success' },
    { name: 'Dilshod M.', score: 63, tone: 'text-warning' },
    { name: 'Malika S.', score: 88, tone: 'text-success' },
  ]

  return (
    <div className={paper} aria-hidden>
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <Eyebrow>Baholar jurnali</Eyebrow>
        <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-success">
          {"Sinf o'rtachasi +6%"}
        </span>
      </div>

      <div className="px-6 py-5">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 pb-3 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">
          <span>{"O'quvchi"}</span>
          <span>Chorak</span>
        </div>
        <div className="divide-y divide-border border-t border-border">
          {rows.map((row) => (
            <div key={row.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 py-3">
              <div className="flex items-center gap-3">
                <span className="grid size-7 place-items-center rounded-full bg-secondary text-[0.68rem] font-semibold text-muted-foreground">
                  {row.name.charAt(0)}
                </span>
                <span className="text-[0.9rem] text-foreground">{row.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-secondary sm:block">
                  <span
                    className="block h-full rounded-full bg-accent/70"
                    style={{ width: `${row.score}%` }}
                  />
                </span>
                <span className={`w-10 text-right text-[0.9rem] font-semibold tabular-nums ${row.tone}`}>
                  {row.score}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* ClassScribe — product row 3.                                        */
/* ------------------------------------------------------------------ */

export function ScribeArtifact() {
  const followUps = [
    "Ali — kasrlarni qayta tushuntirish",
    'Madina — qoʻshimcha topshiriq',
  ]

  return (
    <div className={paper} aria-hidden>
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <Eyebrow>ClassScribe</Eyebrow>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-destructive">
            <span className="size-1.5 rounded-full bg-destructive" />
            Yozilmoqda
          </span>
          <span className="flex items-end gap-0.5">
            {[7, 13, 9, 17, 11, 15, 8, 12].map((h, i) => (
              <span key={i} className="w-1 rounded-full bg-accent/60" style={{ height: h }} />
            ))}
          </span>
        </span>
      </div>

      <div className="px-6 py-5">
        <div className="space-y-2.5 rounded-xl bg-secondary/50 p-4">
          <p className="text-[0.84rem] leading-relaxed text-foreground">
            “Bugun biz kasrlarni qoʻshishni koʻrib chiqamiz…”
          </p>
          <p className="text-[0.84rem] leading-relaxed text-muted-foreground">
            “…umumiy maxraj topib, suratlarni qoʻshamiz.”
          </p>
        </div>

        <p className="mt-5 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">
          Ertangi vazifalar
        </p>
        <ul className="mt-3 space-y-2">
          {followUps.map((task) => (
            <li
              key={task}
              className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-[0.86rem] text-foreground"
            >
              <span className="grid size-5 shrink-0 place-items-center rounded-md bg-accent/10 text-primary">
                <Mic className="size-3" />
              </span>
              {task}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Evening timeline — conceptual, so labels arrive localized via props.*/
/* ------------------------------------------------------------------ */

interface EveningTimelineProps {
  /** "The work" caption above the rail. */
  workLabel: string
  /** Each second-shift task: a clock time + what it is. */
  tasks: { time: string; label: string }[]
  /** The closing node where the product takes over. */
  handledLabel: string
}

export function EveningTimeline({ workLabel, tasks, handledLabel }: EveningTimelineProps) {
  return (
    <div className={`${paper} px-6 py-6`}>
      <p className="font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground">
        {workLabel}
      </p>

      <ol className="mt-5">
        {tasks.map((task) => (
          <li key={task.time} className="relative flex gap-4 pb-6 last:pb-0">
            {/* connecting rail */}
            <span
              aria-hidden
              className="absolute left-[0.3125rem] top-3 h-full w-px bg-border"
            />
            <span
              aria-hidden
              className="relative z-10 mt-1.5 size-2.5 shrink-0 rounded-full border border-border bg-muted-foreground/30"
            />
            <div className="min-w-0">
              <p className="font-mono text-[0.72rem] tabular-nums text-muted-foreground">{task.time}</p>
              <p className="mt-0.5 text-[0.95rem] leading-snug text-foreground">{task.label}</p>
            </div>
          </li>
        ))}

        {/* The turn: the product absorbs the second shift. */}
        <li className="relative flex gap-4">
          <span
            aria-hidden
            className="relative z-10 mt-1 grid size-2.5 shrink-0 place-items-center rounded-full bg-accent"
          />
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[0.95rem] font-semibold leading-snug text-foreground">
              {handledLabel}
              <ArrowRight className="size-4 text-primary" aria-hidden />
            </p>
          </div>
        </li>
      </ol>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Trilingual specimen — inherently multilingual; that is its point.   */
/* ------------------------------------------------------------------ */

interface TrilingualSpecimenProps {
  /** Mono caption above the specimen, localized. */
  caption: string
}

export function TrilingualSpecimen({ caption }: TrilingualSpecimenProps) {
  const lines = [
    { tag: 'UZ', text: "O'quvchilar kasrlarni umumiy maxrajga keltira oladi." },
    { tag: 'RU', text: 'Ученики умеют приводить дроби к общему знаменателю.' },
    { tag: 'EN', text: 'Students can bring fractions to a common denominator.' },
  ]

  return (
    <div className={`${paper} px-6 py-6`} aria-hidden>
      <p className="font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground">
        {caption}
      </p>
      <ul className="mt-4 divide-y divide-border">
        {lines.map((line) => (
          <li key={line.tag} className="flex gap-4 py-3.5">
            <span className="mt-0.5 w-7 shrink-0 font-mono text-[0.68rem] font-semibold tracking-[0.1em] text-primary">
              {line.tag}
            </span>
            <span className="text-pretty text-[0.95rem] leading-snug text-foreground">{line.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
