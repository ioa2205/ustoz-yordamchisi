import Link from 'next/link'
import type { ComponentType } from 'react'
import {
  ArrowUpRight,
  CalendarClock,
  ChartNoAxesColumnIncreasing,
  GraduationCap,
  Library,
  School,
  Sparkles,
} from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import type { CalendarEventItem, CalendarEventsResponse } from '@app/types'
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Eyebrow,
  PageContainer,
  PageHeader,
  cn,
} from '@app/ui'
import { auth } from '@/lib/auth'
import { env } from '@/lib/env'
import { Reveal } from '@/components/motion/Reveal'
import { CommandPaletteFab } from '@/components/dashboard/CommandPaletteFab'

interface LibrarySummary {
  id: string
  type: string
  title: string
  subject: string
  gradeLevel: string | null
  updatedAt: string
}

interface ClassroomSummary {
  id: string
  name: string
  subject: string
  studentCount?: number
  archivedAt?: string | null
}

interface ClassroomsList {
  data: ClassroomSummary[]
}

interface LibraryList {
  items: LibrarySummary[]
}

async function serverFetch<T>(path: string, accessToken: string | undefined): Promise<T | null> {
  if (!accessToken) return null
  try {
    const res = await fetch(`${env.serverApiBaseUrl()}${path}`, {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export default async function DashboardPage() {
  const [t, locale, session] = await Promise.all([
    getTranslations('dashboard'),
    getLocale(),
    auth(),
  ])
  const accessToken = session?.accessToken
  const fullName = session?.user?.fullName ?? session?.user?.name ?? null

  const now = new Date()
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)

  const [eventsRes, libraryRes, classroomsRes] = await Promise.all([
    serverFetch<CalendarEventsResponse>(
      `/calendar/events?from=${encodeURIComponent(now.toISOString())}&to=${encodeURIComponent(tomorrow.toISOString())}`,
      accessToken,
    ),
    serverFetch<LibraryList>('/library?limit=5', accessToken),
    serverFetch<ClassroomsList>('/classrooms?limit=5', accessToken),
  ])

  const todayEvents = (eventsRes?.items ?? []).slice(0, 5)
  const libraryItems = libraryRes?.items ?? []
  const classrooms = classroomsRes?.data ?? []

  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)

  const quickActions: Array<{ href: string; label: string; icon: ComponentType<{ className?: string }> }> = [
    { href: '/lessons/new', label: t('lessonCopilot'), icon: Sparkles },
    { href: '/library', label: t('uploadResource'), icon: Library },
    { href: '/gradebook', label: t('openGradebook'), icon: ChartNoAxesColumnIncreasing },
    { href: '/live-class', label: t('openClassScribe'), icon: GraduationCap },
  ]

  return (
    <PageContainer>
      <Reveal y={10}>
        <PageHeader
          eyebrow={dateLabel}
          title={fullName ? t('greeting', { name: fullName }) : t('greetingFallback')}
          description={t('description')}
        />
      </Reveal>

      {/* Briefing + quick actions — the focal panel of the day. */}
      <Reveal y={12} delay={0.06}>
        <section className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-panel)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_100%_0%,hsl(var(--accent)/0.10),transparent_60%)]"
          />
          <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.05fr_1fr]">
            <div className="flex flex-col justify-center">
              <Eyebrow>{t('atAGlance')}</Eyebrow>
              <p className="mt-4 max-w-md text-pretty font-display text-2xl font-medium leading-snug tracking-[-0.01em] sm:text-[1.75rem]">
                {t('briefingClasses', { count: todayEvents.length })}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="font-normal">
                  {t('libraryStat', { count: libraryItems.length })}
                </Badge>
                <Badge variant="secondary" className="font-normal">
                  {t('classroomStat', { count: classrooms.length })}
                </Badge>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <Eyebrow>{t('quickActions')}</Eyebrow>
              <div className="grid gap-2 sm:grid-cols-2">
                {quickActions.map((action) => (
                  <QuickAction key={action.href} {...action} />
                ))}
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Reveal y={12} delay={0.12}>
          <ListCard
            icon={CalendarClock}
            title={t('todayClasses')}
            description={t('todayClassesDescription')}
          >
            {todayEvents.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="size-5" />}
                title={t('noClassesToday')}
                className="border-0 bg-transparent px-2 py-6"
              />
            ) : (
              <ul className="space-y-1.5">
                {todayEvents.map((event) => (
                  <li key={event.id}>
                    <RowLink href={event.classroomId ? `/classrooms/${event.classroomId}` : '/calendar'}>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{event.title}</div>
                        <div className="mt-0.5 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-muted-foreground">
                          {formatTimeRange(event)}
                          {event.location ? ` · ${event.location}` : ''}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {event.type}
                      </Badge>
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </ListCard>
        </Reveal>

        <Reveal y={12} delay={0.18}>
          <ListCard
            icon={Library}
            title={t('recentLibrary')}
            description={t('recentLibraryDescription')}
            viewAllHref="/library"
            viewAllLabel={t('viewAll')}
            fab={<CommandPaletteFab seed="Create" />}
          >
            {libraryItems.length === 0 ? (
              <EmptyState
                icon={<Library className="size-5" />}
                title={t('noLibraryItems')}
                className="border-0 bg-transparent px-2 py-6"
              />
            ) : (
              <ul className="space-y-1.5">
                {libraryItems.map((item) => (
                  <li key={item.id}>
                    <RowLink href="/library">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          {item.subject}
                          {item.gradeLevel ? ` · ${item.gradeLevel}` : ''}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {prettyType(item.type)}
                      </Badge>
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </ListCard>
        </Reveal>

        <Reveal y={12} delay={0.24}>
          <ListCard
            icon={School}
            title={t('classrooms')}
            description={t('classroomsDescription')}
            viewAllHref="/classrooms"
            viewAllLabel={t('viewAll')}
          >
            {classrooms.length === 0 ? (
              <EmptyState
                icon={<School className="size-5" />}
                title={t('noClassrooms')}
                className="border-0 bg-transparent px-2 py-6"
              />
            ) : (
              <ul className="space-y-1.5">
                {classrooms.map((classroom) => (
                  <li key={classroom.id}>
                    <RowLink href={`/classrooms/${classroom.id}`}>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{classroom.name}</div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          {classroom.subject}
                        </div>
                      </div>
                      {typeof classroom.studentCount === 'number' ? (
                        <Badge variant="outline" className="shrink-0">
                          {t('studentCount', { count: classroom.studentCount })}
                        </Badge>
                      ) : null}
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </ListCard>
        </Reveal>
      </div>
    </PageContainer>
  )
}

function QuickAction({
  href,
  label,
  icon: Icon,
}: {
  href: string
  label: string
  icon: ComponentType<{ className?: string }>
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3 transition-colors hover:border-accent-300 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-100 text-accent-700 transition-colors dark:bg-accent-900/40 dark:text-accent-200">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
    </Link>
  )
}

function ListCard({
  icon: Icon,
  title,
  description,
  viewAllHref,
  viewAllLabel,
  fab,
  children,
}: {
  icon: ComponentType<{ className?: string }>
  title: string
  description: string
  viewAllHref?: string
  viewAllLabel?: string
  fab?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="relative flex h-full flex-col">
      <CardHeader className="space-y-1.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Icon className="size-4 text-accent" />
            {title}
          </CardTitle>
          {viewAllHref && viewAllLabel ? (
            <Link
              href={viewAllHref}
              className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {viewAllLabel}
            </Link>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
      {fab}
    </Card>
  )
}

function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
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

function formatTimeRange(event: CalendarEventItem): string {
  const start = new Date(event.startsAt)
  const end = new Date(event.endsAt)
  const fmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${fmt.format(start)} – ${fmt.format(end)}`
}

function prettyType(type: string): string {
  return type
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
