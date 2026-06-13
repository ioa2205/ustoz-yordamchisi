'use client'

/**
 * Daylight dashboard — the flagship surface (plan.md §2, Phase 3).
 *
 * Pure presentational layer: it receives already-resolved per-widget state
 * (loading / error / ready+empty / ready) and renders the whole screen. The
 * hook wiring lives in {@link DashboardView}; the dev `/dashboard-preview`
 * route feeds this mock data so every state can be screenshotted without a
 * backend. Keeping it data-source-agnostic is also what keeps it testable.
 *
 * Hierarchy is deliberate — NOT a wall of equal cards (plan.md §3 acceptance):
 *   • a time-of-day serif greeting + "today at a glance" hero, then
 *   • a two-column grid — primary (today's schedule, then your classrooms)
 *     and secondary (the coral AI create panel, then recent library).
 * On mobile the grid collapses to one prioritized vertical scroll (most urgent
 * first: schedule → AI → classrooms → library). Coral is reserved strictly for
 * the AI panel; everything structural uses the indigo accent.
 */

import Link from 'next/link'
import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import {
  AlertCircle,
  CalendarClock,
  FileText,
  Library,
  ListChecks,
  Presentation,
  School,
  Sparkles,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Eyebrow,
  PageContainer,
  Skeleton,
  cn,
} from '@app/ui'
import { Reveal, Stagger, StaggerItem } from '@/lib/motion'

// --- Data contracts (mirrors of the slices DashboardView maps from hooks) ----

export type WidgetStatus = 'loading' | 'error' | 'ready'

export interface WidgetData<T> {
  status: WidgetStatus
  items: T[]
  /** True when more rows exist beyond the previewed slice (paginated lists). */
  hasMore?: boolean | undefined
}

export interface DashboardScheduleEvent {
  id: string
  title: string
  startsAt: string
  endsAt: string
  location: string | null
  type: string
  classroomId: string | null
}

export interface DashboardClassroom {
  id: string
  name: string
  subject?: string | undefined
  studentCount?: number | undefined
}

export interface DashboardLibraryItem {
  id: string
  title: string
  type: string
  subject?: string | undefined
  gradeLevel?: string | null | undefined
}

export interface DashboardContentProps {
  fullName: string | null
  /**
   * Hour (0–23) for the time-of-day greeting. Computed on the server for the
   * first paint, then re-derived from the viewer's own clock after mount so the
   * greeting is correct in the reader's timezone (the server can't know it).
   */
  hour: number
  /** Locale-formatted long date for the hero eyebrow — same server→client handoff as `hour`. */
  dateLabel: string
  /** Absolute timestamp (ms) used to pick the "up next" class. Epoch, so timezone-independent. */
  nowMs: number
  schedule: WidgetData<DashboardScheduleEvent>
  classrooms: WidgetData<DashboardClassroom>
  library: WidgetData<DashboardLibraryItem>
  onRetry?: {
    schedule?: (() => void) | undefined
    classrooms?: (() => void) | undefined
    library?: (() => void) | undefined
  }
}

const MAX_ROWS = 5

export function DashboardContent({
  fullName,
  hour,
  dateLabel,
  nowMs,
  schedule,
  classrooms,
  library,
  onRetry,
}: DashboardContentProps) {
  const t = useTranslations('dashboard')
  const locale = useLocale()

  // Server values give an instant, hydration-safe first paint; once mounted we
  // re-derive the hour + date from the viewer's local clock so a reader in a
  // different timezone sees the right greeting/date (the server can't know it).
  const [clock, setClock] = useState({ hour, dateLabel })
  useEffect(() => {
    const now = new Date()
    setClock({
      hour: now.getHours(),
      dateLabel: new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(now),
    })
  }, [locale])

  const greeting = resolveGreeting(t, clock.hour, fullName)
  const events = [...schedule.items].sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  )
  const upNextId = nextEventId(events, nowMs)

  const briefing =
    schedule.status === 'ready' ? (
      t('briefingClasses', { count: events.length })
    ) : schedule.status === 'error' ? (
      t('briefingFallback')
    ) : (
      <Skeleton className="h-5 w-64 max-w-full" />
    )

  return (
    <PageContainer>
      {/* ---- Hero: time-of-day greeting + at-a-glance ---- */}
      <Stagger
        as="section"
        stagger={0.05}
        delayChildren={0.04}
        className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-panel)] sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_120%_at_100%_0%,hsl(var(--accent)/0.12),transparent_60%)]"
        />
        <StaggerItem className="relative">
          <Eyebrow>{clock.dateLabel}</Eyebrow>
        </StaggerItem>
        <StaggerItem className="relative mt-4">
          <h1 className="text-pretty font-display text-3xl font-medium leading-[1.08] tracking-[-0.015em] sm:text-[2.5rem]">
            {greeting}
          </h1>
        </StaggerItem>
        <StaggerItem className="relative mt-3">
          <div className="max-w-xl text-base leading-relaxed text-muted-foreground">
            {briefing}
          </div>
        </StaggerItem>
        <StaggerItem className="relative mt-6">
          <div className="grid grid-cols-3 gap-2 sm:max-w-2xl sm:gap-3">
            <StatTile
              icon={CalendarClock}
              tone="accent"
              label={t('glanceClasses')}
              value={glanceValue(schedule, events.length)}
            />
            <StatTile
              icon={School}
              tone="tertiary"
              label={t('glanceClassrooms')}
              value={glanceValue(classrooms)}
            />
            <StatTile
              icon={Library}
              tone="neutral"
              label={t('glanceLibrary')}
              value={glanceValue(library)}
            />
          </div>
        </StaggerItem>
      </Stagger>

      {/* ---- Two-column grid (mobile: one prioritized vertical scroll) ---- */}
      <Stagger
        stagger={0.06}
        delayChildren={0.2}
        className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start"
      >
        {/* Primary · row 1 — today's schedule (most urgent) */}
        <StaggerItem className="lg:col-span-2 lg:col-start-1 lg:row-start-1">
          <WidgetCard
            icon={CalendarClock}
            title={t('todayClasses')}
            action={
              <WidgetLink href="/calendar">{t('openCalendar')}</WidgetLink>
            }
          >
            <WidgetBody
              data={schedule}
              onRetry={onRetry?.schedule}
              retryLabel={t('retry')}
              errorTitle={t('scheduleError')}
              empty={
                <EmptyState
                  icon={<CalendarClock className="size-5" />}
                  title={t('noClassesToday')}
                  className="border-0 bg-transparent px-2 py-8"
                  action={
                    <Button asChild variant="outline" size="sm">
                      <Link href="/calendar">{t('openCalendar')}</Link>
                    </Button>
                  }
                />
              }
            >
              <ScheduleList events={events} upNextId={upNextId} t={t} />
            </WidgetBody>
          </WidgetCard>
        </StaggerItem>

        {/* Secondary · row 1 — coral AI create panel (AI = coral only) */}
        <StaggerItem className="lg:col-start-3 lg:row-start-1">
          <AiCreateCard t={t} />
        </StaggerItem>

        {/* Primary · row 2 — your classrooms */}
        <StaggerItem className="lg:col-span-2 lg:col-start-1 lg:row-start-2">
          <WidgetCard
            icon={School}
            title={t('classrooms')}
            action={<WidgetLink href="/classrooms">{t('viewAll')}</WidgetLink>}
          >
            <WidgetBody
              data={classrooms}
              onRetry={onRetry?.classrooms}
              retryLabel={t('retry')}
              errorTitle={t('classroomsError')}
              empty={
                <EmptyState
                  icon={<School className="size-5" />}
                  title={t('noClassrooms')}
                  className="border-0 bg-transparent px-2 py-8"
                  action={
                    <Button asChild variant="outline" size="sm">
                      <Link href="/classrooms">{t('createClassroom')}</Link>
                    </Button>
                  }
                />
              }
            >
              <ClassroomsList classrooms={classrooms.items.slice(0, MAX_ROWS)} t={t} />
            </WidgetBody>
          </WidgetCard>
        </StaggerItem>

        {/* Secondary · row 2 — recent library */}
        <StaggerItem className="lg:col-start-3 lg:row-start-2">
          <WidgetCard
            icon={Library}
            title={t('recentLibrary')}
            action={<WidgetLink href="/library">{t('viewAll')}</WidgetLink>}
          >
            <WidgetBody
              data={library}
              onRetry={onRetry?.library}
              retryLabel={t('retry')}
              errorTitle={t('libraryError')}
              empty={
                <EmptyState
                  icon={<Library className="size-5" />}
                  title={t('noLibraryItems')}
                  className="border-0 bg-transparent px-2 py-8"
                  action={
                    <Button asChild variant="ai" size="sm">
                      <Link href="/lessons/new">
                        <Sparkles className="size-4" />
                        {t('lessonCopilot')}
                      </Link>
                    </Button>
                  }
                />
              }
            >
              <LibraryList items={library.items.slice(0, MAX_ROWS)} t={t} />
            </WidgetBody>
          </WidgetCard>
        </StaggerItem>
      </Stagger>
    </PageContainer>
  )
}

// =============================================================================
// Hero pieces
// =============================================================================

type Translate = ReturnType<typeof useTranslations>

const STAT_TONES = {
  accent: 'bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200',
  tertiary:
    'bg-tertiary-100 text-tertiary-700 dark:bg-tertiary-900/40 dark:text-tertiary-200',
  neutral: 'bg-secondary text-foreground',
} as const

function StatTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  /** Null renders a loading shimmer; a string renders the figure. */
  value: string | null
  tone: keyof typeof STAT_TONES
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-secondary/60 p-3 dark:bg-secondary/40">
      <span
        className={cn(
          'flex size-7 items-center justify-center rounded-md',
          STAT_TONES[tone],
        )}
      >
        <Icon className="size-4" />
      </span>
      {value === null ? (
        <Skeleton className="h-7 w-9" />
      ) : (
        <span className="font-display text-2xl font-medium leading-none tracking-[-0.01em] tabular-nums sm:text-[1.75rem]">
          {value}
        </span>
      )}
      <span className="text-xs leading-tight text-muted-foreground">{label}</span>
    </div>
  )
}

/** Loading → null (shimmer); error → "—"; ready → count (+ "+") . */
function glanceValue(data: WidgetData<unknown>, exactCount?: number): string | null {
  if (data.status === 'loading') return null
  if (data.status === 'error') return '—'
  const count = exactCount ?? data.items.length
  return data.hasMore ? `${count}+` : String(count)
}

// =============================================================================
// Generic widget shell + state machine
// =============================================================================

function WidgetCard({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: ComponentType<{ className?: string }>
  title: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2.5 text-base font-semibold">
            <span className="flex size-7 items-center justify-center rounded-md bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
              <Icon className="size-4" />
            </span>
            {title}
          </CardTitle>
          {action}
        </div>
      </CardHeader>
      <CardContent className="pt-1">{children}</CardContent>
    </Card>
  )
}

function WidgetLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded font-mono text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  )
}

function WidgetBody<T>({
  data,
  onRetry,
  retryLabel,
  errorTitle,
  empty,
  children,
}: {
  data: WidgetData<T>
  onRetry?: (() => void) | undefined
  retryLabel: string
  errorTitle: string
  empty: ReactNode
  children: ReactNode
}) {
  if (data.status === 'loading') return <WidgetSkeleton />
  if (data.status === 'error') {
    return (
      <div
        className="flex flex-col items-center gap-4 px-2 py-8 text-center"
        role="alert"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm text-muted-foreground">{errorTitle}</p>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : null}
      </div>
    )
  }
  if (data.items.length === 0) return <>{empty}</>
  return <>{children}</>
}

function WidgetSkeleton() {
  return (
    <ul className="space-y-1" role="status" aria-busy="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 px-3 py-2.5">
          <Skeleton className="size-9 shrink-0 rounded-md" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  )
}

// =============================================================================
// Widget bodies
// =============================================================================

function ScheduleList({
  events,
  upNextId,
  t,
}: {
  events: DashboardScheduleEvent[]
  upNextId: string | null
  t: Translate
}) {
  return (
    <ol className="space-y-0.5">
      {events.slice(0, MAX_ROWS).map((event) => {
        const isUpNext = event.id === upNextId
        return (
          <li key={event.id}>
            <Link
              href={
                event.classroomId
                  ? `/classrooms/${event.classroomId}`
                  : '/calendar'
              }
              className={cn(
                'group flex items-stretch gap-3 rounded-lg px-3 py-2.5 transition-colors',
                'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isUpNext && 'bg-accent-50 dark:bg-accent-900/20',
              )}
            >
              <div className="flex w-16 shrink-0 flex-col items-end justify-center text-right">
                {isUpNext ? (
                  <span className="mb-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-accent">
                    {t('upNext')}
                  </span>
                ) : null}
                <span className="font-mono text-xs font-medium tabular-nums">
                  {formatTime(event.startsAt)}
                </span>
                <span className="font-mono text-[0.65rem] tabular-nums text-muted-foreground">
                  {formatTime(event.endsAt)}
                </span>
              </div>
              <span
                aria-hidden="true"
                className={cn(
                  'w-0.5 shrink-0 rounded-full',
                  isUpNext ? 'bg-accent' : 'bg-border-strong',
                )}
              />
              <div className="min-w-0 flex-1 self-center">
                <div className="truncate font-medium">{event.title}</div>
                {event.location ? (
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {event.location}
                  </div>
                ) : null}
              </div>
              <Badge variant="outline" className="shrink-0 self-center font-normal">
                {t('eventType', { type: event.type })}
              </Badge>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

function ClassroomsList({
  classrooms,
  t,
}: {
  classrooms: DashboardClassroom[]
  t: Translate
}) {
  return (
    <ul className="space-y-0.5">
      {classrooms.map((classroom) => (
        <li key={classroom.id}>
          <RowLink href={`/classrooms/${classroom.id}`}>
            <div className="min-w-0">
              <div className="truncate font-medium">{classroom.name}</div>
              {classroom.subject ? (
                <div className="mt-0.5 truncate text-xs text-muted-foreground">
                  {classroom.subject}
                </div>
              ) : null}
            </div>
            {typeof classroom.studentCount === 'number' ? (
              <Badge variant="outline" className="shrink-0 font-normal">
                {t('studentCount', { count: classroom.studentCount })}
              </Badge>
            ) : null}
          </RowLink>
        </li>
      ))}
    </ul>
  )
}

function LibraryList({
  items,
  t,
}: {
  items: DashboardLibraryItem[]
  t: Translate
}) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => (
        <li key={item.id}>
          <RowLink href="/library">
            <div className="min-w-0">
              <div className="truncate font-medium">{item.title}</div>
              {item.subject ? (
                <div className="mt-0.5 truncate text-xs text-muted-foreground">
                  {item.subject}
                  {item.gradeLevel ? ` · ${item.gradeLevel}` : ''}
                </div>
              ) : null}
            </div>
            <Badge variant="outline" className="shrink-0 font-normal">
              {t('libraryType', { type: item.type })}
            </Badge>
          </RowLink>
        </li>
      ))}
    </ul>
  )
}

function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
        'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      {children}
    </Link>
  )
}

// =============================================================================
// Coral AI create panel — the one coral surface on the dashboard (plan.md §2.2)
// =============================================================================

function AiCreateCard({ t }: { t: Translate }) {
  return (
    <Reveal y={0}>
      <section
        aria-labelledby="dash-ai-title"
        className="relative overflow-hidden rounded-lg border border-ai/25 bg-ai-soft p-5 shadow-[var(--shadow-panel)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_0%_0%,hsl(var(--ai)/0.16),transparent_55%)]"
        />
        <div className="relative">
          <div className="flex items-center gap-2 text-ai-strong">
            <Sparkles className="size-4" />
            <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.22em]">
              {t('aiEyebrow')}
            </span>
          </div>
          <h2
            id="dash-ai-title"
            className="mt-3 text-pretty font-display text-xl font-medium tracking-[-0.01em] text-foreground"
          >
            {t('aiCreateTitle')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ai-strong">
            {t('aiCreateDescription')}
          </p>
          <Button asChild variant="ai" className="mt-4 w-full">
            <Link href="/lessons/new">
              <Sparkles className="size-4" />
              {t('lessonCopilot')}
            </Link>
          </Button>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <AiChip href="/resources/new" icon={FileText} label={t('aiResource')} />
            <AiChip href="/quizzes/new" icon={ListChecks} label={t('aiQuiz')} />
            <AiChip href="/presentations/new" icon={Presentation} label={t('aiSlides')} />
          </div>
        </div>
      </section>
    </Reveal>
  )
}

function AiChip({
  href,
  icon: Icon,
  label,
}: {
  href: string
  icon: ComponentType<{ className?: string }>
  label: string
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-[3.25rem] flex-col items-center justify-center gap-1 rounded-md border border-ai/20 bg-card/60 px-2 py-2 text-center text-ai-strong transition-colors hover:border-ai/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai dark:bg-card/40"
    >
      <Icon className="size-4" />
      <span className="text-[0.7rem] font-medium leading-none">{label}</span>
    </Link>
  )
}

// =============================================================================
// Helpers
// =============================================================================

function resolveGreeting(
  t: Translate,
  hour: number,
  fullName: string | null,
): string {
  const slot = hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening'
  if (fullName) {
    if (slot === 'Morning') return t('greetingMorning', { name: fullName })
    if (slot === 'Afternoon') return t('greetingAfternoon', { name: fullName })
    return t('greetingEvening', { name: fullName })
  }
  if (slot === 'Morning') return t('greetingMorningFallback')
  if (slot === 'Afternoon') return t('greetingAfternoonFallback')
  return t('greetingEveningFallback')
}

/** The soonest class still running or yet to start today, for the "up next" cue. */
function nextEventId(
  events: DashboardScheduleEvent[],
  nowMs: number,
): string | null {
  for (const event of events) {
    if (Date.parse(event.endsAt) >= nowMs) return event.id
  }
  return null
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}
