import Link from 'next/link'
import { BookOpen, CalendarClock, ChartNoAxesColumnIncreasing, GraduationCap, Library, School, Sparkles } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import type {
  CalendarEventItem,
  CalendarEventsResponse,
} from '@app/types'
import {
  AppButton,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageContainer,
  PageHeader,
  cn,
} from '@app/ui'
import { auth } from '@/lib/auth'
import { env } from '@/lib/env'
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
  const [t, session] = await Promise.all([getTranslations('dashboard'), auth()])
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

  return (
    <PageContainer>
      <PageHeader
        title={fullName ? t('greeting', { name: fullName }) : t('greetingFallback')}
        description={t('description')}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('morningBriefing')}</CardTitle>
              <Badge variant="secondary">{t('comingSoon')}</Badge>
            </div>
            <CardDescription>{t('morningBriefingDescription')}</CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('quickActions')}</CardTitle>
            <CardDescription>{t('quickActionsDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <AppButton asChild variant="outline" className="justify-start">
              <Link href="/lesson-copilot">
                <Sparkles className="size-4" />
                {t('lessonCopilot')}
              </Link>
            </AppButton>
            <AppButton asChild variant="outline" className="justify-start">
              <Link href="/library">
                <Library className="size-4" />
                {t('uploadResource')}
              </Link>
            </AppButton>
            <AppButton asChild variant="outline" className="justify-start">
              <Link href="/gradebook">
                <ChartNoAxesColumnIncreasing className="size-4" />
                {t('openGradebook')}
              </Link>
            </AppButton>
            <AppButton asChild variant="outline" className="justify-start">
              <Link href="/class-scribe">
                <GraduationCap className="size-4" />
                {t('openClassScribe')}
              </Link>
            </AppButton>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="size-4 text-muted-foreground" />
              {t('todayClasses')}
            </CardTitle>
            <CardDescription>{t('todayClassesDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {todayEvents.length === 0 ? (
              <EmptyState title={t('noClassesToday')} className="border-0 p-2" />
            ) : (
              <ul className="space-y-2">
                {todayEvents.map((event) => (
                  <li key={event.id}>
                    <Link
                      href={event.classroomId ? `/classrooms/${event.classroomId}` : '/calendar'}
                      className={cn(
                        'block rounded-md border p-3 text-sm transition-colors',
                        'hover:bg-accent-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{event.title}</span>
                        <Badge variant="outline">{event.type}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatTimeRange(event)}
                        {event.location ? ` · ${event.location}` : ''}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="relative">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Library className="size-4 text-muted-foreground" />
                {t('recentLibrary')}
              </CardTitle>
              <Link href="/library" className="text-xs text-muted-foreground hover:underline">
                {t('viewAll')}
              </Link>
            </div>
            <CardDescription>{t('recentLibraryDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {libraryItems.length === 0 ? (
              <EmptyState title={t('noLibraryItems')} className="border-0 p-2" />
            ) : (
              <ul className="space-y-2">
                {libraryItems.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/library`}
                      className={cn(
                        'flex items-center justify-between rounded-md border p-3 text-sm transition-colors',
                        'hover:bg-accent-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.subject}
                          {item.gradeLevel ? ` · ${item.gradeLevel}` : ''}
                        </div>
                      </div>
                      <Badge variant="outline">{prettyType(item.type)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
          <CommandPaletteFab seed="Create" />
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <School className="size-4 text-muted-foreground" />
                {t('classrooms')}
              </CardTitle>
              <Link href="/classrooms" className="text-xs text-muted-foreground hover:underline">
                {t('viewAll')}
              </Link>
            </div>
            <CardDescription>{t('classroomsDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {classrooms.length === 0 ? (
              <EmptyState title={t('noClassrooms')} className="border-0 p-2" />
            ) : (
              <ul className="space-y-2">
                {classrooms.map((classroom) => (
                  <li key={classroom.id}>
                    <Link
                      href={`/classrooms/${classroom.id}`}
                      className={cn(
                        'flex items-center justify-between rounded-md border p-3 text-sm transition-colors',
                        'hover:bg-accent-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{classroom.name}</div>
                        <div className="text-xs text-muted-foreground">{classroom.subject}</div>
                      </div>
                      {typeof classroom.studentCount === 'number' ? (
                        <Badge variant="outline">
                          {t('studentCount', { count: classroom.studentCount })}
                        </Badge>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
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
