'use client'

/**
 * Today — the teacher's first screen (concept 18).
 *
 * Pure presentation: it receives resolved per-block state and renders the
 * page; the hook wiring lives in {@link DashboardView}, and the dev
 * `/preview-dashboard` route feeds it fixtures so every state can be seen
 * without a backend.
 *
 * One question per block, in the order a teacher asks them between lessons:
 * what's next (the one dark block), how the day runs, what to start, and who
 * needs help. Two columns on a wide page, one stack on a phone.
 */

import Link from 'next/link'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronRight,
  CircleCheck,
  FilePlus2,
  FileText,
  FolderPlus,
  MapPin,
  RotateCw,
  Timer,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { initialsOf } from '@/lib/initials'
import {
  buildAgenda,
  focusOf,
  type AgendaItem,
  type AttentionReason,
  type AttentionStudent,
  type DashboardClassroom,
  type DashboardEvent,
  type WidgetStatus,
} from './model'

export interface DashboardContentProps {
  firstName: string | null
  /** 0–23 in the viewer's timezone (DashboardView re-derives it once hydrated). */
  hour: number
  /** Long weekday + date, already formatted for the locale. */
  dateLabel: string
  /** "Now", as an epoch — decides what is done, under way and next. */
  nowMs: number
  schedule: { status: WidgetStatus; events: readonly DashboardEvent[] }
  classrooms: readonly DashboardClassroom[]
  attention: {
    status: WidgetStatus
    students: readonly AttentionStudent[]
    hasClassrooms: boolean
  }
  onRetry?:
    | {
        schedule?: (() => void) | undefined
        attention?: (() => void) | undefined
      }
    | undefined
}

const AGENDA_ROWS = 7
const ATTENTION_ROWS = 3

const QUICK = [
  { key: 'lesson', href: '/lessons/new', icon: FilePlus2 },
  { key: 'material', href: '/resources/new', icon: FolderPlus },
  { key: 'grades', href: '/gradebook', icon: ChartNoAxesColumnIncreasing },
  { key: 'record', href: '/live-class', icon: AudioLines },
] as const

const stagger = (i: number) => ({ '--i': i }) as CSSProperties

/**
 * At display size the heading face sets commas and full stops visibly apart
 * from the word before them ("Madina ."). Wrapping them lets CSS tuck them in
 * (`.ua-tuck`) without asking translators to mark punctuation up.
 */
function tuck(text: string): ReactNode {
  return text
    .split(/([,.!?])/)
    .map((part, index) =>
      part.length === 1 && ',.!?'.includes(part) ? (
        <span key={index} className="ua-tuck">
          {part}
        </span>
      ) : (
        part
      ),
    )
}

export function DashboardContent({
  firstName,
  hour,
  dateLabel,
  nowMs,
  schedule,
  classrooms,
  attention,
  onRetry,
}: DashboardContentProps) {
  const t = useTranslations('dashboard')
  const locale = useLocale()

  const byId = useMemo(
    () => new Map(classrooms.map((classroom) => [classroom.id, classroom])),
    [classrooms],
  )
  const agenda = useMemo(
    () => buildAgenda(schedule.events, byId, nowMs),
    [schedule.events, byId, nowMs],
  )
  const focus = focusOf(agenda)

  // Teachers here read the day in 24-hour time, whatever the interface language.
  const clock = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    [locale],
  )
  const time = (iso: string) => clock.format(new Date(iso))
  const span = (item: DashboardEvent) =>
    item.allDay ? t('agenda.allDay') : `${time(item.startsAt)} – ${time(item.endsAt)}`

  const duration = (ms: number) => {
    const total = Math.max(1, Math.round(ms / 60_000))
    const h = Math.floor(total / 60)
    const m = total % 60
    if (h === 0) return t('duration.minutes', { m })
    if (m === 0) return t('duration.hours', { h })
    return t('duration.hoursMinutes', { h, m })
  }
  const when = (item: AgendaItem) =>
    item.state === 'now'
      ? t('until', { time: time(item.endsAt) })
      : t('startsIn', { duration: duration(Date.parse(item.startsAt) - nowMs) })

  const period = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening'
  const date = dateLabel.charAt(0).toLocaleUpperCase(locale) + dateLabel.slice(1)

  let summary: ReactNode = null
  if (schedule.status === 'loading') {
    summary = <span className="ua-skel ua-hero-skel" aria-hidden="true" />
  } else if (schedule.status === 'ready') {
    if (agenda.length === 0) {
      summary = t('summary.free')
    } else {
      const lessons = agenda.filter((item) => item.type === 'LESSON').length
      const tail = !focus
        ? t('summary.done')
        : focus.state === 'now'
          ? t('summary.now', { type: focus.type, time: time(focus.endsAt) })
          : t('summary.next', { type: focus.type, when: when(focus) })
      summary = (
        <>
          {t.rich('summary.lessons', {
            count: lessons,
            b: (chunks) => <strong>{chunks}</strong>,
          })}{' '}
          {tail}
        </>
      )
    }
  }

  return (
    <div className="ua-page">
      <header className="ua-hero ua-in">
        <h1>
          {tuck(firstName ? t('greeting', { period, name: firstName }) : t('greetingAnon', { period }))}
        </h1>
        <p className="ua-hero-date">{date}</p>
        {summary ? <p className="ua-hero-line">{summary}</p> : null}
      </header>

      <div className="ua-dash">
        <div className="ua-dash-grid">
          <NextBlock
            status={schedule.status}
            focus={focus}
            finished={agenda.length > 0}
            span={span}
            when={when}
            subjectOf={(id) => (id ? byId.get(id)?.subject : undefined)}
            onRetry={onRetry?.schedule}
          />

          <section
            className="ua-card ua-area-agenda ua-in"
            style={stagger(2)}
            aria-labelledby="ua-agenda-title"
            aria-busy={schedule.status === 'loading'}
          >
            <div className="ua-card-head">
              <h2 id="ua-agenda-title" className="ua-card-title">
                {t('agenda.title')}
              </h2>
              <Link href="/calendar" className="ua-card-link">
                {t('agenda.all')}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            {schedule.status === 'loading' ? (
              <AgendaSkeleton />
            ) : schedule.status === 'error' ? (
              <Problem text={t('next.error')} onRetry={onRetry?.schedule} />
            ) : agenda.length === 0 ? (
              <Empty
                icon={<CalendarPlus size={22} aria-hidden="true" />}
                title={t('agenda.emptyTitle')}
                body={t('agenda.emptyBody')}
                action={
                  <Link href="/calendar" className="ua-card-link">
                    {t('agenda.emptyCta')}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                }
              />
            ) : (
              <>
                <ol className="ua-agenda">
                  {agenda.slice(0, AGENDA_ROWS).map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.classroomId ? `/classrooms/${item.classroomId}` : '/calendar'}
                        className="ua-agenda-row"
                        data-state={item.state}
                      >
                        <span className="ua-agenda-dot" aria-hidden="true" />
                        <span className="ua-agenda-time">{span(item)}</span>
                        <span className="ua-agenda-what">
                          <b>{item.heading}</b>
                          {item.topic ? <small>{item.topic}</small> : null}
                        </span>
                        <StateChip item={item} />
                      </Link>
                    </li>
                  ))}
                </ol>
                {agenda.length > AGENDA_ROWS ? (
                  <p className="ua-agenda-more">
                    <Link href="/calendar" className="ua-card-link">
                      {t('agenda.more', { count: agenda.length - AGENDA_ROWS })}
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </p>
                ) : null}
              </>
            )}
          </section>

          <section className="ua-card ua-area-quick ua-in" style={stagger(1)} aria-labelledby="ua-quick-title">
            <div className="ua-card-head">
              <div>
                <h2 id="ua-quick-title" className="ua-card-title">
                  {t('quick.title')}
                </h2>
                <p className="ua-card-sub">{t('quick.sub')}</p>
              </div>
            </div>
            <ul className="ua-quick">
              {QUICK.map(({ key, href, icon: Icon }) => (
                <li key={key}>
                  <Link href={href}>
                    <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                    <span>{t(`quick.${key}`)}</span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section
            className="ua-card ua-area-attention ua-in"
            style={stagger(3)}
            aria-labelledby="ua-attention-title"
            aria-busy={attention.status === 'loading'}
          >
            <div className="ua-card-head">
              <h2 id="ua-attention-title" className="ua-card-title">
                {t('attention.title')}
              </h2>
              <Link href="/interventions" className="ua-card-link">
                {t('attention.all')}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <AttentionBody attention={attention} onRetry={onRetry?.attention} />
          </section>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Next — the dark block
// ---------------------------------------------------------------------------

function NextBlock({
  status,
  focus,
  finished,
  span,
  when,
  subjectOf,
  onRetry,
}: {
  status: WidgetStatus
  focus: AgendaItem | null
  /** True when today had entries and all of them are over. */
  finished: boolean
  span: (item: DashboardEvent) => string
  when: (item: AgendaItem) => string
  subjectOf: (classroomId: string | null) => string | undefined
  onRetry?: (() => void) | undefined
}) {
  const t = useTranslations('dashboard')

  if (status === 'loading') {
    return (
      <section className="ua-next ua-area-next ua-in" aria-labelledby="ua-next-title" aria-busy="true">
        <div className="ua-next-top">
          <h2 id="ua-next-title" className="uy-eyebrow">
            {t('next.eyebrow', { type: 'LESSON' })}
          </h2>
        </div>
        <div className="ua-next-body" aria-hidden="true">
          <div style={{ flex: 1 }}>
            <span className="ua-skel" style={{ width: '58%', height: 34, borderRadius: 10 }} />
            <span className="ua-skel" style={{ width: '40%', height: 18, marginTop: 16 }} />
            <span className="ua-skel" style={{ width: '52%', height: 16, marginTop: 10 }} />
          </div>
        </div>
        <div className="ua-next-actions" aria-hidden="true">
          <span className="ua-skel" style={{ height: 54, borderRadius: 13 }} />
          <span className="ua-skel" style={{ height: 54, borderRadius: 13 }} />
        </div>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="ua-next ua-area-next ua-in" aria-labelledby="ua-next-title">
        <div className="ua-next-top">
          <h2 id="ua-next-title" className="uy-eyebrow">
            {t('next.eyebrow', { type: 'LESSON' })}
          </h2>
        </div>
        <p className="ua-next-note">{t('next.error')}</p>
        {onRetry ? (
          <button type="button" className="ua-retry" onClick={onRetry}>
            <RotateCw size={16} aria-hidden="true" />
            {t('retry')}
          </button>
        ) : null}
      </section>
    )
  }

  if (!focus) {
    return (
      <section className="ua-next ua-area-next ua-in" aria-labelledby="ua-next-title">
        <div className="ua-next-top">
          <h2 id="ua-next-title" className="uy-eyebrow">
            {t('next.today')}
          </h2>
        </div>
        <div className="ua-next-body">
          <div>
            <p className="ua-next-time">{finished ? t('next.doneTitle') : t('next.freeTitle')}</p>
            <p className="ua-next-note">{finished ? t('next.doneBody') : t('next.freeBody')}</p>
          </div>
          <span className="ua-next-plate" aria-hidden="true">
            <CalendarDays size={46} strokeWidth={1.5} />
          </span>
        </div>
        <div className="ua-next-actions">
          <Link href="/lessons/new" className="ua-next-btn">
            <FilePlus2 size={19} aria-hidden="true" />
            {t('next.planLesson')}
          </Link>
          <Link href="/calendar" className="ua-next-btn" data-tone="quiet">
            <CalendarDays size={19} aria-hidden="true" />
            {t('next.openCalendar')}
          </Link>
        </div>
      </section>
    )
  }

  const lesson = focus.type === 'LESSON'
  const prepare = new URLSearchParams()
  const subject = subjectOf(focus.classroomId)
  if (focus.topic) prepare.set('topic', focus.topic)
  if (subject) prepare.set('subject', subject)
  if (focus.classroomId) prepare.set('classroomId', focus.classroomId)
  const prepareHref = prepare.size > 0 ? `/lessons/new?${prepare}` : '/lessons/new'
  const whenText = when(focus)

  return (
    <section className="ua-next ua-area-next ua-in" aria-labelledby="ua-next-title">
      <div className="ua-next-top">
        <h2 id="ua-next-title" className="uy-eyebrow">
          {focus.state === 'now'
            ? t('next.eyebrowNow', { type: focus.type })
            : t('next.eyebrow', { type: focus.type })}
        </h2>
        <p className="ua-next-when">
          <Timer size={18} aria-hidden="true" />
          {whenText.charAt(0).toLocaleUpperCase() + whenText.slice(1)}
        </p>
      </div>

      <div className="ua-next-body">
        <div>
          <p className="ua-next-time">{span(focus)}</p>
          <p className="ua-next-class">{focus.heading}</p>
          {focus.topic ? <p className="ua-next-topic">{focus.topic}</p> : null}
          {focus.location ? (
            <p className="ua-next-room">
              <MapPin size={18} aria-hidden="true" />
              {focus.location}
            </p>
          ) : null}
        </div>
        <span className="ua-next-plate" aria-hidden="true">
          {lesson ? (
            <BookOpen size={48} strokeWidth={1.5} />
          ) : (
            <CalendarDays size={46} strokeWidth={1.5} />
          )}
        </span>
      </div>

      <div className="ua-next-actions">
        {lesson && focus.classroomId ? (
          <>
            <Link href={`/classrooms/${focus.classroomId}`} className="ua-next-btn">
              <Users size={19} aria-hidden="true" />
              {t('next.open')}
            </Link>
            <Link href={prepareHref} className="ua-next-btn" data-tone="quiet">
              <FileText size={19} aria-hidden="true" />
              {t('next.prepare')}
            </Link>
          </>
        ) : lesson ? (
          // A lesson on the calendar that isn't tied to a class has no class
          // page to open; preparing it comes first instead.
          <>
            <Link href={prepareHref} className="ua-next-btn">
              <FileText size={19} aria-hidden="true" />
              {t('next.prepare')}
            </Link>
            <Link href="/calendar" className="ua-next-btn" data-tone="quiet">
              <CalendarDays size={19} aria-hidden="true" />
              {t('next.calendar')}
            </Link>
          </>
        ) : (
          <Link href="/calendar" className="ua-next-btn">
            <CalendarDays size={19} aria-hidden="true" />
            {t('next.calendar')}
          </Link>
        )}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function StateChip({ item }: { item: AgendaItem }) {
  const t = useTranslations('dashboard')
  if (item.state === 'done') {
    return (
      <span className="ua-chip ua-agenda-state" data-tone="ok">
        <Check size={14} strokeWidth={2.4} aria-hidden="true" />
        {t('agenda.done')}
      </span>
    )
  }
  if (item.state === 'now') {
    return (
      <span className="ua-chip ua-agenda-state" data-tone="accent">
        {t('agenda.now')}
      </span>
    )
  }
  if (item.state === 'next') {
    return (
      <span className="ua-chip ua-agenda-state" data-tone="accent">
        {t('agenda.next', { type: item.type })}
      </span>
    )
  }
  return null
}

function AttentionBody({
  attention,
  onRetry,
}: {
  attention: DashboardContentProps['attention']
  onRetry?: (() => void) | undefined
}) {
  const t = useTranslations('dashboard')

  const reason = (value: AttentionReason | null) => {
    if (!value) return null
    switch (value.kind) {
      case 'missing':
        return t('attention.reason.missing', { count: value.count })
      case 'attendance':
        return t('attention.reason.attendance', { rate: value.rate })
      case 'grades':
        return t('attention.reason.grades')
      default:
        return t('attention.reason.work')
    }
  }

  if (attention.status === 'loading') {
    return (
      <div aria-hidden="true">
        <span className="ua-skel" style={{ height: 96, borderRadius: 15 }} />
        <div className="ua-people">
          {[0, 1, 2].map((row) => (
            <div key={row} className="ua-skel-row">
              <span className="ua-skel" style={{ width: 44, height: 44, borderRadius: '50%' }} />
              <span style={{ flex: 1 }}>
                <span className="ua-skel" style={{ width: '55%' }} />
                <span className="ua-skel" style={{ width: '35%', height: 12, marginTop: 8 }} />
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (attention.status === 'error') {
    return <Problem text={t('attention.error')} onRetry={onRetry} />
  }
  if (!attention.hasClassrooms) {
    return (
      <Empty
        icon={<Users size={22} aria-hidden="true" />}
        title={t('attention.noClassesTitle')}
        body={t('attention.noClassesBody')}
        action={
          <Link href="/classrooms" className="ua-card-link">
            {t('attention.createClass')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      />
    )
  }
  if (attention.students.length === 0) {
    return (
      <Empty
        tone="ok"
        icon={<CircleCheck size={22} aria-hidden="true" />}
        title={t('attention.clearTitle')}
        body={t('attention.clearBody')}
      />
    )
  }

  return (
    <>
      <div className="ua-alert">
        <span className="ua-alert-icon" aria-hidden="true">
          <TriangleAlert size={22} />
        </span>
        <b>{t('attention.alertTitle', { count: attention.students.length })}</b>
        <p>{t('attention.alertBody')}</p>
        <Link href="/interventions" className="ua-alert-btn">
          {t('attention.review')}
        </Link>
      </div>
      <ul className="ua-people">
        {attention.students.slice(0, ATTENTION_ROWS).map((student) => {
          const meta = [student.classroomName, reason(student.reason)].filter(Boolean).join(' · ')
          return (
            <li key={student.studentId}>
              {/* With the class, the profile opens with its notes, grades and
                  support plan for that class. */}
              <Link href={`/students/${student.studentId}?classroomId=${student.classroomId}`}>
                <span className="ua-initials" aria-hidden="true">
                  {initialsOf(student.name)}
                </span>
                <div>
                  <b>{student.name}</b>
                  {meta ? <small>{meta}</small> : null}
                </div>
                {student.average !== null ? (
                  <span className="ua-score">
                    <span className="sr-only">{t('attention.average')} </span>
                    {student.average}%
                  </span>
                ) : null}
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function AgendaSkeleton() {
  return (
    <div className="ua-agenda" aria-hidden="true">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="ua-agenda-row">
          <span className="ua-agenda-dot" />
          <span className="ua-skel ua-agenda-time" style={{ width: 92 }} />
          <span className="ua-agenda-what">
            <span className="ua-skel" style={{ width: '58%' }} />
            <span className="ua-skel" style={{ width: '38%', height: 12, marginTop: 8 }} />
          </span>
        </div>
      ))}
    </div>
  )
}

function Empty({
  icon,
  title,
  body,
  action,
  tone,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
  tone?: 'ok' | undefined
}) {
  return (
    <div className="ua-empty">
      <span className="ua-empty-mark" data-tone={tone} aria-hidden="true">
        {icon}
      </span>
      <b>{title}</b>
      <p>{body}</p>
      {action}
    </div>
  )
}

function Problem({ text, onRetry }: { text: string; onRetry?: (() => void) | undefined }) {
  const t = useTranslations('dashboard')
  return (
    <div className="ua-empty">
      <span className="ua-empty-mark" aria-hidden="true">
        <TriangleAlert size={22} />
      </span>
      <b>{text}</b>
      {onRetry ? (
        <button type="button" className="ua-retry" onClick={onRetry}>
          <RotateCw size={16} aria-hidden="true" />
          {t('retry')}
        </button>
      ) : null}
    </div>
  )
}
