'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Mail, MessageSquarePlus, Phone, Plus } from 'lucide-react'
import { studentNoteCategories } from '@app/zod-schemas/academic'
import type { AttendanceStatus, LearningGoal, StudentNote } from '@app/types'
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
  Textarea,
  cn,
} from '@app/ui'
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

const ATT_CLASS: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-success/20 text-success-foreground',
  ABSENT: 'bg-destructive/20 text-destructive',
  LATE: 'bg-warning/20 text-warning-foreground',
  EXCUSED: 'bg-info/20 text-info-foreground',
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
  const [contactOpen, setContactOpen] = useState(false)

  if (student.isLoading)
    return <PageContainer><LoadingState /></PageContainer>
  if (student.isError || !student.data)
    return (
      <PageContainer>
        <ErrorState title={tc('loadFailed')} onRetry={() => student.refetch()} />
      </PageContainer>
    )

  const s = student.data
  const phone = s.phoneE164 ?? s.phone
  const parent = s.parentEmail ?? s.parentPhoneE164 ?? s.parentPhone

  return (
    <PageContainer>
      <PageHeader
        eyebrow={ts('student')}
        title={
          <span className="flex items-center gap-3.5">
            <Avatar className="size-12 border border-border">
              <AvatarFallback className="bg-accent-100 font-display text-base font-medium text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
                {initials(s.fullName)}
              </AvatarFallback>
            </Avatar>
            {s.fullName}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-3 text-sm">
            {s.email ? (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {s.email}
              </span>
            ) : null}
            {phone ? (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {phone}
              </span>
            ) : null}
            <span className="text-muted-foreground">
              {t('parentContact')}: {parent ?? t('noParent')}
            </span>
          </span>
        }
        actions={
          <AppButton variant="outline" onClick={() => setContactOpen(true)}>
            <MessageSquarePlus className="mr-1.5 h-4 w-4" />
            {t('logContact')}
          </AppButton>
        }
      />

      <Tabs defaultValue="attendance">
        <TabsList className="flex-wrap">
          <TabsTrigger value="grades">{tt('grades')}</TabsTrigger>
          <TabsTrigger value="attendance">{tt('attendance')}</TabsTrigger>
          <TabsTrigger value="notes">{tt('notes')}</TabsTrigger>
          <TabsTrigger value="communication">{tt('communication')}</TabsTrigger>
          <TabsTrigger value="interventions">{tt('interventions')}</TabsTrigger>
          <TabsTrigger value="standards">{tt('standards')}</TabsTrigger>
        </TabsList>

        <TabsContent value="grades">
          <EmptyState title={t('gradesNote')} />
        </TabsContent>

        <TabsContent value="attendance">
          <AttendanceTab studentId={studentId} attClass={ATT_CLASS} statusLabel={(st) => ta(st.toLowerCase())} emptyLabel={t('noAttendance')} dateLabel={t('date')} />
        </TabsContent>

        <TabsContent value="notes">
          <NotesTab studentId={studentId} classroomId={classroomId} />
        </TabsContent>

        <TabsContent value="communication">
          <CommunicationTab studentId={studentId} onLog={() => setContactOpen(true)} />
        </TabsContent>

        <TabsContent value="interventions">
          <EmptyState
            title={t('interventionsNote')}
            action={
              classroomId ? (
                <AppButton asChild variant="outline">
                  <Link href={`/classrooms/${classroomId}/interventions`}>{tt('interventions')}</Link>
                </AppButton>
              ) : undefined
            }
          />
        </TabsContent>

        <TabsContent value="standards">
          <StandardsTab studentId={studentId} />
        </TabsContent>
      </Tabs>

      <LogContactDialog
        studentId={studentId}
        classroomId={classroomId}
        open={contactOpen}
        onOpenChange={setContactOpen}
      />
    </PageContainer>
  )
}

function AttendanceTab({
  studentId,
  attClass,
  statusLabel,
  emptyLabel,
  dateLabel,
}: {
  studentId: string
  attClass: Record<AttendanceStatus, string>
  statusLabel: (s: AttendanceStatus) => string
  emptyLabel: string
  dateLabel: string
}) {
  const q = useStudentAttendance(studentId)
  if (q.isLoading) return <LoadingState />
  const records = q.data ?? []
  if (records.length === 0) return <EmptyState title={emptyLabel} />
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
      {records.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
          <span className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-muted-foreground">{r.date}</span>
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', attClass[r.status])}>
            {statusLabel(r.status)}
          </span>
        </div>
      ))}
      <span className="sr-only">{dateLabel}</span>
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
      <div className="flex items-end gap-2">
        <div className="w-40">
          <AppFormField id="note-cat" label={t('noteCategory')}>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="note-cat"><SelectValue /></SelectTrigger>
              <SelectContent>
                {studentNoteCategories.map((c) => (
                  <SelectItem key={c} value={c}>{titleCase(c)}</SelectItem>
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
        <AppButton onClick={add} disabled={!body.trim() || create.isPending}>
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
  const goalsQ = useStudentGoals(studentId)
  if (standardsQ.isLoading || goalsQ.isLoading) return <LoadingState />
  const standards = standardsQ.data ?? []
  const goals: LearningGoal[] = goalsQ.data ?? []

  if (standards.length === 0 && goals.length === 0)
    return <EmptyState title={t('noStandards')} />

  return (
    <div className="space-y-3">
      {standards.map((raw, i) => {
        const st = raw as { id?: string; code?: string; title?: string; masteryLevel?: string }
        return (
          <div key={st.id ?? i} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
            <span>{[st.code, st.title].filter(Boolean).join(' · ') || `#${i + 1}`}</span>
            {st.masteryLevel ? <Badge variant="outline">{titleCase(st.masteryLevel)}</Badge> : null}
          </div>
        )
      })}
      {goals.map((g) => (
        <div key={g.id} className="space-y-1 rounded-md border px-3 py-2">
          <div className="flex items-center justify-between text-sm">
            <span>{g.title}</span>
            <span className="tabular-nums text-muted-foreground">{g.progressPercentage}%</span>
          </div>
          <Progress value={g.progressPercentage} />
        </div>
      ))}
    </div>
  )
}
