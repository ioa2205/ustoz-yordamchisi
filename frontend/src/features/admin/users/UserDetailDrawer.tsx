'use client'

import { useFormatter, useTranslations } from 'next-intl'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
} from '@app/ui'
import {
  useAdminUser,
  useAdminUserSessions,
  useAdminUserTimeline,
} from '../hooks'
import type { UserTimelineKind } from '../api/types'
import { StatusPill, RoleBadge } from './badges'
import { UserActions } from './UserActions'

// Categorical timeline dots mapped onto the Daylight palette (kept visually
// distinct). `ai_call` uses coral on purpose — coral means intelligence (§2).
const KIND_TONE: Record<UserTimelineKind, string> = {
  session: 'bg-primary',
  ai_call: 'bg-ai',
  content: 'bg-tertiary',
  audit: 'bg-destructive',
}

export function UserDetailDrawer({
  userId,
  open,
  onOpenChange,
}: {
  userId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('admin')
  const detail = useAdminUser(open ? userId ?? undefined : undefined)
  const u = detail.data

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:w-[720px] sm:max-w-[720px]"
      >
        <SheetHeader className="border-b p-5">
          {detail.isLoading || !u ? (
            <Skeleton className="h-12 w-64" />
          ) : (
            <>
              <SheetTitle className="flex items-center gap-2 text-lg">
                {u.fullName}
                <StatusPill status={u.status} />
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2">
                {u.email}
                <RoleBadge role={u.role} />
              </SheetDescription>
            </>
          )}
        </SheetHeader>

        {u && (
          <Tabs defaultValue="profile" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="mx-5 mt-3 flex w-auto flex-wrap justify-start gap-1">
              <TabsTrigger value="profile">{t('drawer.tabs.profile')}</TabsTrigger>
              <TabsTrigger value="timeline">{t('drawer.tabs.timeline')}</TabsTrigger>
              <TabsTrigger value="sessions">{t('drawer.tabs.sessions')}</TabsTrigger>
              <TabsTrigger value="lifecycle">{t('drawer.tabs.lifecycle')}</TabsTrigger>
            </TabsList>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <TabsContent value="profile">
                <ProfileTab detail={u} />
              </TabsContent>
              <TabsContent value="timeline">
                <TimelineTab userId={u.id} open={open} />
              </TabsContent>
              <TabsContent value="sessions">
                <SessionsTab userId={u.id} open={open} />
              </TabsContent>
              <TabsContent value="lifecycle">
                <UserActions
                  variant="panel"
                  user={{ id: u.id, fullName: u.fullName, email: u.email, status: u.status }}
                />
              </TabsContent>
            </div>
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value ?? '—'}</dd>
    </div>
  )
}

function ProfileTab({ detail }: { detail: NonNullable<ReturnType<typeof useAdminUser>['data']> }) {
  const t = useTranslations('admin')
  const format = useFormatter()
  const fmtDate = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' }) : '—')
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4">
        <Field label={t('drawer.profile.school')} value={detail.schoolName} />
        <Field label={t('drawer.profile.subject')} value={detail.subject} />
        <Field label={t('drawer.profile.phone')} value={detail.phoneE164} />
        <Field label={t('drawer.profile.authProvider')} value={detail.authProvider} />
        <Field label={t('drawer.profile.createdAt')} value={fmtDate(detail.createdAt)} />
        <Field label={t('drawer.profile.lastLogin')} value={fmtDate(detail.lastLoginAt)} />
      </dl>
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t('drawer.profile.counts')}
        </p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <Stat n={detail.counts.classrooms} label={t('drawer.profile.classrooms')} />
          <Stat n={detail.counts.students} label={t('drawer.profile.students')} />
          <Stat n={detail.counts.lessonPlans} label={t('drawer.profile.lessonPlans')} />
          <Stat n={detail.counts.aiCalls30d} label={t('drawer.profile.aiCalls')} />
          <Stat
            n={format.number(detail.counts.aiCostUsd30d, { style: 'currency', currency: 'USD' })}
            label={t('drawer.profile.aiCost')}
          />
        </div>
      </div>
    </div>
  )
}

function Stat({ n, label }: { n: React.ReactNode; label: string }) {
  return (
    <div className="rounded-md border p-2">
      <p className="text-lg font-semibold">{n}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function TimelineTab({ userId, open }: { userId: string; open: boolean }) {
  const t = useTranslations('admin')
  const format = useFormatter()
  const timeline = useAdminUserTimeline(open ? userId : undefined)
  const entries = timeline.data?.pages.flatMap((p) => p.data) ?? []

  if (timeline.isLoading) return <Skeleton className="h-40 w-full" />
  if (entries.length === 0)
    return <p className="text-sm text-muted-foreground">{t('drawer.timeline.empty')}</p>

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {entries.map((e) => (
          <li key={e.id} className="flex gap-3">
            <span className={cn('mt-1 size-2 shrink-0 rounded-full', KIND_TONE[e.kind])} aria-hidden />
            <div className="min-w-0">
              <p className="text-sm">{e.summary}</p>
              <time className="text-xs text-muted-foreground" dateTime={e.at}>
                {format.relativeTime(new Date(e.at))}
              </time>
            </div>
          </li>
        ))}
      </ul>
      {timeline.hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => timeline.fetchNextPage()}
          disabled={timeline.isFetchingNextPage}
        >
          {t('drawer.loadMore')}
        </Button>
      )}
    </div>
  )
}

function SessionsTab({ userId, open }: { userId: string; open: boolean }) {
  const t = useTranslations('admin')
  const format = useFormatter()
  const sessions = useAdminUserSessions(open ? userId : undefined)

  if (sessions.isLoading) return <Skeleton className="h-40 w-full" />
  const rows = sessions.data ?? []
  if (rows.length === 0)
    return <p className="text-sm text-muted-foreground">{t('drawer.sessions.empty')}</p>

  return (
    <ul className="space-y-2">
      {rows.map((s) => (
        <li key={s.id} className="rounded-md border p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium">{s.ipAddress ?? t('drawer.sessions.unknownIp')}</span>
            {s.live ? (
              <span className="text-xs font-medium text-success">{t('drawer.sessions.live')}</span>
            ) : (
              <span className="text-xs text-muted-foreground">{t('drawer.sessions.revoked')}</span>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">{s.userAgent ?? '—'}</p>
          <p className="text-xs text-muted-foreground">
            {t('drawer.sessions.lastSeen')}: {format.relativeTime(new Date(s.lastSeenAt))}
          </p>
        </li>
      ))}
    </ul>
  )
}
