'use client'

import { useMemo, useState, type ComponentType } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Mail, MessageSquarePlus, Phone, Plus, School, Users } from 'lucide-react'
import { studentNoteCategories } from '@app/zod-schemas/academic'
import type {
  AttendanceStatus,
  LearningGoal,
  RiskScore,
  StudentNote,
} from '@app/types'
import {
  AppButton,
  AppFormField,
  Avatar,
  AvatarFallback,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageContainer,
  PageHeader,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
} from '@app/ui'
import { Stagger, StaggerItem } from '@/lib/motion'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { getFromCacheList } from '@/features/_shared/format'
import { useClassroom } from '@/features/classrooms/hooks'
import { useRiskScores } from '@/features/interventions/hooks'
import {
  useCreateStudentNote,
  useStudent,
  useStudentAttendance,
  useStudentCommunication,
  useStudentGoals,
  useStudentNotes,
  useStudentStandards,
} from './hooks'
import { LogContactDialog } from './LogContactDialog'

// Attendance status → semantic tone (warning/danger scale, never coral) per §2.2.
const ATT_CLASS: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-success/15 text-success-foreground',
  ABSENT: 'bg-destructive/15 text-destructive',
  LATE: 'bg-warning/20 text-warning-foreground',
  EXCUSED: 'bg-info/15 text-info-foreground',
}

function titleCase(s: string): string {
  return s.charAt(0) + s.slice(1).toLowerCase()
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

export function StudentProfile({
  studentId,
  classroomId,
}: {
  studentId: string
  classroomId?: string | undefined
}) {
  const t = useTranslations('classroom.profile')
  const ts = useTranslations('students')
  const tt = useTranslations('classroom.profile.tabs')
  const ta = useTranslations('classroom.attendance')
  const tc = useTranslations('classroom.common')
  const student = useStudent(studentId)
  const classroom = useClassroom(classroomId)
  const riskQuery = useRiskScores(classroomId)
  const [contactOpen, setContactOpen] = useState(false)

  const risk = useMemo<RiskScore | undefined>(() => {
    if (!classroomId) return undefined
    return getFromCacheList<RiskScore>(riskQuery.data?.pages).find(
      (r) => r.studentId === studentId,
    )
  }, [riskQuery.data, classroomId, studentId])

  if (student.isLoading)
    return (
      <PageContainer>
        <LoadingState />
      </PageContainer>
    )
  if (student.isError || !student.data)
    return (
      <PageContainer>
        <ErrorState title={tc('loadFailed')} onRetry={() => student.refetch()} />
      </PageContainer>
    )

  const s = student.data
  const phone = s.phoneE164 ?? s.phone
  const parent = s.parentEmail ?? s.parentPhoneE164 ?? s.parentPhone
  const classroomName = classroom.data?.name

  return (
    <PageContainer>
      <Stagger className="space-y-6">
        <StaggerItem>
          <PageHeader
            eyebrow={ts('student')}
            title={
              <span className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                <Avatar className="size-12 border border-border">
                  <AvatarFallback className="bg-accent-100 font-display text-base font-medium text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
                    {initials(s.fullName)}
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0">{s.fullName}</span>
                {risk ? <RiskScoreBadge score={risk} /> : null}
              </span>
            }
            actions={
              <AppButton variant="outline" onClick={() => setContactOpen(true)}>
                <MessageSquarePlus className="mr-1.5 h-4 w-4" />
                {t('logContact')}
              </AppButton>
            }
          />
        </StaggerItem>

        {/* Key facts — a calm hairline-divided panel (Linear/Stripe density). */}
        <StaggerItem>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            <Fact icon={Mail} label={t('email')} value={s.email} />
            <Fact icon={Phone} label={t('phone')} value={phone} />
            <Fact icon={Users} label={t('parentContact')} value={parent} />
            <Fact icon={School} label={t('classroom')} value={classroomName} />
          </dl>
        </StaggerItem>

        <StaggerItem>
          <Tabs defaultValue="attendance">
            {/* Mobile: the tab rail scrolls horizontally (swipeable) instead of
                wrapping; the hairline spans the full width on the wrapper. */}
            <div className="overflow-x-auto border-b border-border">
              <TabsList className="w-max border-b-0">
                <TabsTrigger value="grades">{tt('grades')}</TabsTrigger>
                <TabsTrigger value="attendance">{tt('attendance')}</TabsTrigger>
                <TabsTrigger value="standards">{tt('standards')}</TabsTrigger>
                <TabsTrigger value="goals">{tt('goals')}</TabsTrigger>
                <TabsTrigger value="notes">{tt('notes')}</TabsTrigger>
                <TabsTrigger value="communication">{tt('communication')}</TabsTrigger>
                <TabsTrigger value="interventions">{tt('interventions')}</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="grades" className="pt-2">
              <EmptyState
                title={t('gradesNote')}
                description={t('gradesNoteDescription')}
                action={
                  classroomId ? (
                    <AppButton asChild variant="outline">
                      <Link href={`/classrooms/${classroomId}/gradebook`}>
                        {t('openGradebook')}
                      </Link>
                    </AppButton>
                  ) : undefined
                }
              />
            </TabsContent>

            <TabsContent value="attendance" className="pt-2">
              <AttendanceTab
                studentId={studentId}
                attClass={ATT_CLASS}
                statusLabel={(st) => ta(st.toLowerCase())}
                rateLabel={(rate) => t('presentRate', { rate })}
                countLabel={(count) => t('records', { count })}
                emptyLabel={t('noAttendance')}
                dateLabel={t('date')}
              />
            </TabsContent>

            <TabsContent value="standards" className="pt-2">
              <StandardsTab studentId={studentId} />
            </TabsContent>

            <TabsContent value="goals" className="pt-2">
              <GoalsTab studentId={studentId} />
            </TabsContent>

            <TabsContent value="notes" className="pt-2">
              <NotesTab studentId={studentId} classroomId={classroomId} />
            </TabsContent>

            <TabsContent value="communication" className="pt-2">
              <CommunicationTab studentId={studentId} onLog={() => setContactOpen(true)} />
            </TabsContent>

            <TabsContent value="interventions" className="pt-2">
              <EmptyState
                title={t('interventionsNote')}
                action={
                  classroomId ? (
                    <AppButton asChild variant="outline">
                      <Link href={`/classrooms/${classroomId}/interventions`}>
                        {tt('interventions')}
                      </Link>
                    </AppButton>
                  ) : undefined
                }
              />
            </TabsContent>
          </Tabs>
        </StaggerItem>
      </Stagger>

      <LogContactDialog
        studentId={studentId}
        classroomId={classroomId}
        open={contactOpen}
        onOpenChange={setContactOpen}
      />
    </PageContainer>
  )
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value?: string | null | undefined
}) {
  return (
    <div className="flex items-start gap-2.5 bg-card px-3.5 py-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <dt className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </dt>
        <dd className="mt-0.5 truncate text-sm">{value || '—'}</dd>
      </div>
    </div>
  )
}

function AttendanceTab({
  studentId,
  attClass,
  statusLabel,
  rateLabel,
  countLabel,
  emptyLabel,
  dateLabel,
}: {
  studentId: string
  attClass: Record<AttendanceStatus, string>
  statusLabel: (s: AttendanceStatus) => string
  rateLabel: (rate: number) => string
  countLabel: (count: number) => string
  emptyLabel: string
  dateLabel: string
}) {
  const q = useStudentAttendance(studentId)
  const records = useMemo(() => q.data ?? [], [q.data])
  const rate = useMemo(() => {
    if (records.length === 0) return 0
    const present = records.filter((r) => r.status === 'PRESENT').length
    return Math.round((present / records.length) * 100)
  }, [records])

  if (q.isLoading) return <LoadingState />
  if (records.length === 0) return <EmptyState title={emptyLabel} />

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold tabular-nums',
            rate >= 90
              ? 'bg-success/15 text-success-foreground'
              : rate >= 75
                ? 'bg-warning/20 text-warning-foreground'
                : 'bg-destructive/15 text-destructive',
          )}
        >
          {rateLabel(rate)}
        </span>
        <span className="text-xs text-muted-foreground">{countLabel(records.length)}</span>
      </div>
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {records.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
          >
            <span className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-muted-foreground">
              {r.date}
            </span>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-xs font-medium',
                attClass[r.status],
              )}
            >
              {statusLabel(r.status)}
            </span>
          </div>
        ))}
        <span className="sr-only">{dateLabel}</span>
      </div>
    </div>
  )
}

function NotesTab({
  studentId,
  classroomId,
}: {
  studentId: string
  classroomId?: string | undefined
}) {
  const t = useTranslations('classroom.profile')
  const q = useStudentNotes(studentId, classroomId)
  const create = useCreateStudentNote(studentId)
  const [category, setCategory] = useState<string>('GENERAL')
  const [body, setBody] = useState('')

  if (!classroomId) return <EmptyState title={t('noNotesContext')} />
  if (q.isLoading) return <LoadingState />
  const notes: StudentNote[] = q.data ?? []

  function add() {
    if (!body.trim()) return
    create.mutate(
      { classroomId, studentId, category, body: body.trim() },
      { onSuccess: () => setBody('') },
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="sm:w-40">
          <AppFormField id="note-cat" label={t('noteCategory')}>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="note-cat">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {studentNoteCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {titleCase(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </AppFormField>
        </div>
        <Input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder={t('noteBody')}
        />
        <AppButton
          onClick={add}
          disabled={!body.trim() || create.isPending}
          aria-label={t('addNote')}
        >
          <Plus className="h-4 w-4" />
        </AppButton>
      </div>
      {notes.length === 0 ? (
        <EmptyState title={t('noNotes')} />
      ) : (
        <div className="space-y-2">
          {notes.map((n) => (
            <Card key={n.id}>
              <CardContent className="flex items-start justify-between gap-3 py-3 text-sm">
                <span>{n.body}</span>
                <Badge variant="outline">{titleCase(n.category)}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function CommunicationTab({ studentId, onLog }: { studentId: string; onLog: () => void }) {
  const t = useTranslations('classroom.profile')
  const tch = useTranslations('classroom.profile.contact')
  const q = useStudentCommunication(studentId)
  if (q.isLoading) return <LoadingState />
  const logs = q.data ?? []
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <AppButton variant="outline" size="sm" onClick={onLog}>
          <MessageSquarePlus className="mr-1.5 h-4 w-4" />
          {t('logContact')}
        </AppButton>
      </div>
      {logs.length === 0 ? (
        <EmptyState title={t('noCommunication')} />
      ) : (
        logs.map((c) => (
          <Card key={c.id}>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 py-3">
              <CardTitle className="text-sm">{c.subject || tch(c.channel)}</CardTitle>
              <Badge variant="secondary">{tch(c.channel)}</Badge>
            </CardHeader>
            <CardContent className="space-y-2 pb-3 text-sm">
              <p>{c.body}</p>
              {c.actionItems?.length ? (
                <ul className="list-inside list-disc text-muted-foreground">
                  {c.actionItems.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}

function StandardsTab({ studentId }: { studentId: string }) {
  const t = useTranslations('classroom.profile')
  const standardsQ = useStudentStandards(studentId)
  if (standardsQ.isLoading) return <LoadingState />
  const standards = standardsQ.data ?? []

  if (standards.length === 0) return <EmptyState title={t('noStandards')} />

  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
      {standards.map((raw, i) => {
        const st = raw as { id?: string; code?: string; title?: string; masteryLevel?: string }
        return (
          <div
            key={st.id ?? i}
            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
          >
            <span className="min-w-0 truncate">
              {[st.code, st.title].filter(Boolean).join(' · ') || `#${i + 1}`}
            </span>
            {st.masteryLevel ? (
              <Badge variant="outline" className="shrink-0">
                {titleCase(st.masteryLevel)}
              </Badge>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

function GoalsTab({ studentId }: { studentId: string }) {
  const t = useTranslations('classroom.profile')
  const goalsQ = useStudentGoals(studentId)
  if (goalsQ.isLoading) return <LoadingState />
  const goals: LearningGoal[] = goalsQ.data ?? []

  if (goals.length === 0) return <EmptyState title={t('noGoals')} />

  return (
    <div className="space-y-2.5">
      {goals.map((g) => (
        <Card key={g.id}>
          <CardContent className="space-y-2 py-3.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 font-medium">{g.title}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {g.progressPercentage}%
              </span>
            </div>
            <Progress value={g.progressPercentage} />
            {g.description ? (
              <p className="text-xs leading-relaxed text-muted-foreground">{g.description}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
