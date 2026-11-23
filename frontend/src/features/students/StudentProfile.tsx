'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowRight, ArrowUp, Lock, MessageSquarePlus, Target } from 'lucide-react'
import { studentNoteCategories } from '@app/zod-schemas/academic'
import type {
  Assignment,
  AttendanceStatus,
  Grade,
  LearningGoal,
  RiskLevel,
  Student,
  StudentNote,
} from '@app/types'
import {
  Button,
  Empty,
  Initials,
  LinkButton,
  LoadingRows,
  PageHead,
  Pill,
  Problem,
  Progress,
  Segmented,
  StatStrip,
  TableWrap,
  Textarea,
} from '@/components/ua'
import { api, call } from '@/lib/api/client'
import { toPage } from '@/features/_shared/pagination'
import { formatDayMonth } from '@/lib/dates'
import { useWhen } from '@/lib/use-when'
import { latestPerStudent, riskDigestQuery } from '@/features/classrooms/class-pulse'
import { useClassroom } from '@/features/classrooms/hooks'
import { useGradebook, flattenGradebook } from '@/features/grades/hooks'
import { useInterventions } from '@/features/interventions/hooks'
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
import { routes } from '@/lib/routes'

type Tab = 'overview' | 'results' | 'attendance' | 'goals' | 'communication'
const TABS: Tab[] = ['overview', 'results', 'attendance', 'goals', 'communication']

const ATT_TONE: Record<AttendanceStatus, 'ok' | 'warn' | 'danger' | 'accent'> = {
  PRESENT: 'ok',
  LATE: 'warn',
  ABSENT: 'danger',
  EXCUSED: 'accent',
}
const ATT_KEY: Record<AttendanceStatus, string> = {
  PRESENT: 'present',
  LATE: 'late',
  ABSENT: 'absent',
  EXCUSED: 'excused',
}
const RISK_TONE: Record<RiskLevel, 'ok' | 'warn' | 'danger'> = {
  LOW: 'ok',
  MEDIUM: 'warn',
  HIGH: 'danger',
  CRITICAL: 'danger',
}

interface ResultRow {
  assignment: Assignment
  grade: Grade | undefined
  pct: number | null
  classAvg: number | null
  date: string | null
}

/**
 * One pupil (concept 31), seen through one class: their numbers, recent
 * results against the class, attendance, goals, contact with home, and the
 * teacher's own notes. Opened without a class, it uses the pupil's first.
 */
export function StudentProfile({ studentId, classroomId }: { studentId: string; classroomId?: string | undefined }) {
  const t = useTranslations('classroom.profile')
  const tabsT = useTranslations('classroom.profile.tabs')
  const levels = useTranslations('classroom.risk.level')
  const list = useTranslations('classroom.list')
  const roster = useTranslations('classroom.tabs')
  const common = useTranslations('common')
  const student = useStudent(studentId)
  const [tab, setTab] = useState<Tab>('overview')
  const [contactOpen, setContactOpen] = useState(false)

  // Opened without a class (search, a link from elsewhere): find theirs.
  const lookup = useQuery({
    queryKey: ['students', 'classes-of', studentId, student.data?.fullName ?? null],
    enabled: !classroomId && Boolean(student.data?.fullName),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const page = toPage<Student>(
        await call(api.GET('/students', { params: { query: { q: student.data!.fullName.slice(0, 120), limit: 20 } } })),
      )
      return page.items.find((row) => row.id === studentId)?.classrooms ?? []
    },
  })
  const classId = classroomId ?? lookup.data?.[0]?.id
  const classroom = useClassroom(classId)
  const risk = useQuery({ ...riskDigestQuery(classId ?? '__none__'), enabled: Boolean(classId) })
  const gradebook = useGradebook(classId)
  const attendance = useStudentAttendance(studentId)

  const myRisk = useMemo(
    () => latestPerStudent(risk.data?.items ?? []).find((score) => score.studentId === studentId),
    [risk.data, studentId],
  )

  const results = useMemo<ResultRow[]>(() => {
    const { assignments, grades } = flattenGradebook(gradebook.data?.pages)
    const byAssignment = new Map<string, Grade[]>()
    for (const grade of grades) {
      const bucket = byAssignment.get(grade.assignmentId) ?? []
      bucket.push(grade)
      byAssignment.set(grade.assignmentId, bucket)
    }
    return assignments
      .map((assignment) => {
        const all = (byAssignment.get(assignment.id) ?? []).filter((g) => g.score !== null && g.score !== undefined)
        const grade = (byAssignment.get(assignment.id) ?? []).find((g) => g.studentId === studentId)
        const pct = grade?.score != null && assignment.maxScore ? Math.round((grade.score / assignment.maxScore) * 100) : null
        const classAvg =
          all.length && assignment.maxScore
            ? Math.round(all.reduce((sum, g) => sum + ((g.score ?? 0) / assignment.maxScore) * 100, 0) / all.length)
            : null
        return { assignment, grade, pct, classAvg, date: assignment.dueAt ?? grade?.updatedAt ?? assignment.createdAt ?? null }
      })
      .sort((a, b) => Date.parse(b.date ?? '') - Date.parse(a.date ?? ''))
  }, [gradebook.data, studentId])

  const records = useMemo(
    () => (attendance.data ?? []).filter((record) => !classId || record.classroomId === classId),
    [attendance.data, classId],
  )

  if (student.isLoading) {
    return (
      <div className="ua-page">
        <section className="ua-card">
          <LoadingRows rows={4} label={common('loading')} />
        </section>
      </div>
    )
  }
  if (student.isError || !student.data) {
    return (
      <div className="ua-page">
        <PageHead size="compact" title={t('errorTitle')} />
        <section className="ua-card">
          <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void student.refetch()} />
        </section>
      </div>
    )
  }

  const s = student.data
  const parent = s.parentEmail ?? s.parentPhoneE164 ?? s.parentPhone
  const classLabel = classroom.data
    ? classroom.data.subject && !classroom.data.name.toLowerCase().includes(classroom.data.subject.toLowerCase())
      ? `${classroom.data.name} • ${classroom.data.subject}`
      : classroom.data.name
    : null
  const level = myRisk ? myRisk.level ?? myRisk.riskLevel : undefined

  const graded = results.filter((row) => row.pct !== null)
  const average = graded.length ? Math.round(graded.reduce((sum, row) => sum + (row.pct ?? 0), 0) / graded.length) : null
  const presentish = records.filter((record) => record.status === 'PRESENT' || record.status === 'LATE').length
  const rate = records.length ? Math.round((presentish / records.length) * 100) : null

  const crumbs = [
    { label: list('title'), href: routes.classes() },
    ...(classId && classLabel ? [{ label: classLabel, href: routes.class(classId) }] : []),
    ...(classId ? [{ label: roster('roster'), href: routes.classStudents(classId) }] : []),
    { label: s.fullName },
  ]

  return (
    <div className="ua-page">
      <PageHead
        crumbs={crumbs}
        crumbsLabel={common('breadcrumbs')}
        lead={<Initials name={s.fullName} size="lg" tone={level && RISK_TONE[level] === 'danger' ? 'danger' : 'accent'} />}
        title={s.fullName}
        sub={
          <span className="ua-meta">
            {classLabel ? <span>{classLabel}</span> : null}
            <span>{parent ? t('parentYes') : t('parentNo')}</span>
            {level ? (
              <span>
                <Pill tone={RISK_TONE[level]}>{`${t('statRisk')}: ${levels(level)}`}</Pill>
              </span>
            ) : null}
          </span>
        }
        actions={
          <Button icon={<MessageSquarePlus size={18} aria-hidden="true" />} onClick={() => setContactOpen(true)}>
            {t('logContact')}
          </Button>
        }
      />

      <div className="ua-rtabs" role="tablist" aria-label={t('tabsLabel')}>
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`st-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`st-panel-${key}`}
            tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
            onKeyDown={(event) => {
              const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
              if (!step) return
              event.preventDefault()
              const next = TABS[(TABS.indexOf(key) + step + TABS.length) % TABS.length]!
              setTab(next)
              document.getElementById(`st-tab-${next}`)?.focus()
            }}
          >
            {tabsT(key)}
          </button>
        ))}
      </div>

      <div id={`st-panel-${tab}`} role="tabpanel" aria-labelledby={`st-tab-${tab}`} className="ua-stack">
        {!classId && !lookup.isLoading && tab !== 'communication' && tab !== 'goals' ? (
          <section className="ua-card">
            <Empty title={t('noClassTitle')} body={t('noClassBody')} />
          </section>
        ) : tab === 'overview' ? (
          <>
            <StatStrip
              loading={gradebook.isLoading}
              items={[
                { key: 'avg', label: t('statAverage'), value: average ?? '—', unit: average !== null ? '%' : undefined },
                {
                  key: 'submitted',
                  label: t('statSubmitted'),
                  value: graded.length,
                  unit: `/ ${results.length}`,
                },
                { key: 'att', label: t('statAttendance'), value: rate ?? '—', unit: rate !== null ? '%' : undefined },
                {
                  key: 'risk',
                  label: t('statRisk'),
                  value: level ? levels(level) : t('riskNone'),
                  tone: level ? (RISK_TONE[level] === 'ok' ? undefined : RISK_TONE[level]) : undefined,
                },
              ]}
            />
            <div className="ua-split">
              <div className="ua-stack">
                <ResultsCard rows={results.slice(0, 6)} loading={gradebook.isLoading} classId={classId} onAll={() => setTab('results')} />
              </div>
              <div className="ua-stack">
                <NotesCard studentId={studentId} classroomId={classId} />
                <NextStep studentId={studentId} classroomId={classId} />
              </div>
            </div>
          </>
        ) : tab === 'results' ? (
          <>
            <ResultsCard rows={results} loading={gradebook.isLoading} classId={classId} full />
            <Standards studentId={studentId} />
          </>
        ) : tab === 'attendance' ? (
          <AttendanceCard records={records} loading={attendance.isLoading} rate={rate} />
        ) : tab === 'goals' ? (
          <Goals studentId={studentId} />
        ) : (
          <Communication studentId={studentId} onLog={() => setContactOpen(true)} />
        )}
      </div>

      <LogContactDialog studentId={studentId} classroomId={classId} open={contactOpen} onOpenChange={setContactOpen} />
    </div>
  )
}

function ResultsCard({
  rows,
  loading,
  classId,
  full,
  onAll,
}: {
  rows: ResultRow[]
  loading: boolean
  classId: string | undefined
  full?: boolean
  onAll?: () => void
}) {
  const t = useTranslations('classroom.profile')
  const common = useTranslations('common')
  const locale = useLocale()

  return (
    <section className="ua-card ua-in" aria-labelledby="st-results">
      <div className="ua-card-head">
        <h2 id="st-results" className="ua-card-title">
          {full ? t('allResults') : t('resultsTitle')}
        </h2>
        {!full && onAll && rows.length > 0 ? (
          <button type="button" className="ua-card-link" onClick={onAll}>
            {t('resultsAll')}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        ) : classId ? (
          <Link href={routes.classJournal(classId, { view: 'marks' })} className="ua-card-link">
            {t('openGradebook')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      {loading ? (
        <LoadingRows rows={4} label={common('loading')} />
      ) : rows.length === 0 ? (
        <Empty title={t('noResultsTitle')} body={t('noResultsBody')} />
      ) : (
        <TableWrap label={full ? t('allResults') : t('resultsTitle')}>
          <table className="ua-table">
            <thead>
              <tr>
                <th scope="col">{t('colTask')}</th>
                <th scope="col">{t('colDate')}</th>
                <th scope="col" className="ua-num">
                  {t('colResult')}
                </th>
                <th scope="col" className="ua-num">
                  {t('colClassAvg')}
                </th>
                <th scope="col" className="ua-num">
                  {t('colDiff')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const diff = row.pct !== null && row.classAvg !== null ? row.pct - row.classAvg : null
                return (
                  <tr key={row.assignment.id}>
                    <td className="ua-wrap">{row.assignment.title}</td>
                    <td className="ua-muted">{row.date ? formatDayMonth(new Date(row.date), locale) : '—'}</td>
                    <td className="ua-num">
                      {row.pct !== null ? <b>{row.pct}%</b> : <Pill tone="warn">{t('notSubmitted')}</Pill>}
                    </td>
                    <td className="ua-num ua-muted">{row.classAvg !== null ? `${row.classAvg}%` : '—'}</td>
                    <td className="ua-num">
                      {diff === null ? (
                        <span className="ua-muted">—</span>
                      ) : (
                        <span className="ua-diff" data-tone={diff >= 0 ? 'up' : 'down'}>
                          {diff >= 0 ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />}
                          {diff > 0 ? `+${diff}` : diff}%
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </TableWrap>
      )}
    </section>
  )
}

function NotesCard({ studentId, classroomId }: { studentId: string; classroomId: string | undefined }) {
  const t = useTranslations('classroom.profile')
  const common = useTranslations('common')
  const when = useWhen()
  const notes = useStudentNotes(studentId, classroomId)
  const create = useCreateStudentNote(studentId)
  const [category, setCategory] = useState<(typeof studentNoteCategories)[number]>('GENERAL')
  const [body, setBody] = useState('')

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!classroomId || !body.trim()) return
    create.mutate({ classroomId, studentId, category, body: body.trim() }, { onSuccess: () => setBody('') })
  }

  const items: StudentNote[] = notes.data ?? []
  return (
    <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="st-notes">
      <div className="ua-card-head">
        <div>
          <h2 id="st-notes" className="ua-card-title">
            {t('notesTitle')}
          </h2>
          <p className="ua-card-sub ua-lock">
            <Lock size={14} aria-hidden="true" />
            {t('notesSub')}
          </p>
        </div>
      </div>
      {notes.isLoading ? (
        <LoadingRows rows={2} label={common('loading')} />
      ) : items.length === 0 ? (
        <p className="ua-hint">{t('noNotes')}</p>
      ) : (
        <ul className="ua-notes">
          {items.slice(0, 5).map((note) => (
            <li key={note.id}>
              <small>
                {t(`noteCategories.${note.category}`)} • {when(note.createdAt)}
              </small>
              <p>{note.body}</p>
            </li>
          ))}
        </ul>
      )}
      {classroomId ? (
        <form className="ua-note-form" onSubmit={onSubmit}>
          <Segmented
            label={t('noteCategory')}
            value={category}
            onChange={setCategory}
            fill
            options={studentNoteCategories.map((value) => ({ value, label: t(`noteCategories.${value}`) }))}
          />
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t('notePlaceholder')}
            aria-label={t('notePlaceholder')}
            rows={3}
            maxLength={500}
          />
          <div className="ua-note-foot">
            <small className="ua-muted">{body.length}/500</small>
            <Button tone="primary" size="sm" type="submit" busy={create.isPending} disabled={!body.trim() || create.isPending}>
              {t('noteSave')}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  )
}

function NextStep({ studentId, classroomId }: { studentId: string; classroomId: string | undefined }) {
  const t = useTranslations('classroom.profile')
  const types = useTranslations('classroom.interventions.type')
  const plans = useInterventions(classroomId)
  const plan = (plans.data ?? []).find(
    (item) => item.studentId === studentId && ['IN_PROGRESS', 'PLANNED', 'SUGGESTED'].includes(item.status),
  )
  return (
    <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="st-next">
      <div className="ua-card-head">
        <h2 id="st-next" className="ua-card-title">
          {t('nextStepTitle')}
        </h2>
        <Target size={20} className="ua-muted" aria-hidden="true" />
      </div>
      {plan ? (
        <div className="ua-facts ua-facts-stack">
          {plan.aiRationale ? (
            <div>
              <dt>{t('nextEvidence')}</dt>
              <dd className="ua-wrap-text">{plan.aiRationale}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('nextPlan')}</dt>
            <dd className="ua-wrap-text">
              {plan.title} <span className="ua-muted">• {types(plan.type)}</span>
            </dd>
          </div>
        </div>
      ) : (
        <p className="ua-hint">{t('nextNone')}</p>
      )}
      {classroomId ? (
        <div className="ua-form-actions" data-start="">
          <LinkButton size="sm" href={routes.classSupport(classroomId)}>
            {t('openPlans')}
          </LinkButton>
        </div>
      ) : null}
    </section>
  )
}

function AttendanceCard({
  records,
  loading,
  rate,
}: {
  records: Array<{ id: string; date: string; status: AttendanceStatus }>
  loading: boolean
  rate: number | null
}) {
  const t = useTranslations('classroom.profile')
  const att = useTranslations('classroom.attendance')
  const common = useTranslations('common')
  const locale = useLocale()
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date))
  return (
    <section className="ua-card ua-in" aria-labelledby="st-att">
      <div className="ua-card-head">
        <div>
          <h2 id="st-att" className="ua-card-title">
            {t('attendanceTitle')}
          </h2>
          {records.length ? (
            <p className="ua-card-sub">
              {rate !== null ? t('presentRate', { rate }) : null} • {t('records', { count: records.length })}
            </p>
          ) : null}
        </div>
      </div>
      {loading ? (
        <LoadingRows rows={4} label={common('loading')} />
      ) : sorted.length === 0 ? (
        <p className="ua-hint">{t('noAttendance')}</p>
      ) : (
        <ul className="ua-plain-list">
          {sorted.map((record) => {
            const [y, m, d] = record.date.slice(0, 10).split('-').map(Number) as [number, number, number]
            return (
              <li key={record.id}>
                <span>{formatDayMonth(new Date(y, m - 1, d), locale)}</span>
                <Pill tone={ATT_TONE[record.status]}>{att(ATT_KEY[record.status])}</Pill>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Goals({ studentId }: { studentId: string }) {
  const t = useTranslations('classroom.profile')
  const common = useTranslations('common')
  const goals = useStudentGoals(studentId)
  const items: LearningGoal[] = goals.data ?? []
  return (
    <section className="ua-card ua-in" aria-labelledby="st-goals">
      <div className="ua-card-head">
        <h2 id="st-goals" className="ua-card-title">
          {t('goalsTitle')}
        </h2>
      </div>
      {goals.isLoading ? (
        <LoadingRows rows={3} label={common('loading')} />
      ) : items.length === 0 ? (
        <p className="ua-hint">{t('noGoals')}</p>
      ) : (
        <ul className="ua-goals">
          {items.map((goal) => (
            <li key={goal.id}>
              <div className="ua-goal-top">
                <b>{goal.title}</b>
                <Pill tone={goal.status === 'ACHIEVED' ? 'ok' : undefined}>{t(`goalStatus.${goal.status}`)}</Pill>
              </div>
              <Progress value={goal.progressPercentage} label={goal.title} />
              <small>
                {goal.progressPercentage}%{goal.description ? ` • ${goal.description}` : ''}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Communication({ studentId, onLog }: { studentId: string; onLog: () => void }) {
  const t = useTranslations('classroom.profile')
  const channels = useTranslations('classroom.profile.contact')
  const common = useTranslations('common')
  const locale = useLocale()
  const logs = useStudentCommunication(studentId)
  const items = logs.data ?? []
  return (
    <section className="ua-card ua-in" aria-labelledby="st-comm">
      <div className="ua-card-head">
        <h2 id="st-comm" className="ua-card-title">
          {t('communicationTitle')}
        </h2>
        <Button size="sm" icon={<MessageSquarePlus size={16} aria-hidden="true" />} onClick={onLog}>
          {t('logContact')}
        </Button>
      </div>
      {logs.isLoading ? (
        <LoadingRows rows={3} label={common('loading')} />
      ) : items.length === 0 ? (
        <p className="ua-hint">{t('noCommunication')}</p>
      ) : (
        <ul className="ua-notes">
          {items.map((log) => (
            <li key={log.id}>
              <small>
                {channels(log.channel)} • {formatDayMonth(new Date(log.occurredAt ?? log.createdAt), locale)}
              </small>
              {log.subject ? <b>{log.subject}</b> : null}
              <p>{log.body}</p>
              {log.actionItems?.length ? (
                <ul className="ua-bullets">
                  {log.actionItems.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Standards({ studentId }: { studentId: string }) {
  const t = useTranslations('classroom.profile')
  const standards = useStudentStandards(studentId)
  const items = (standards.data ?? []) as Array<{ id?: string; code?: string; title?: string; masteryLevel?: string }>
  if (standards.isLoading || items.length === 0) return null
  return (
    <section className="ua-card ua-in" aria-labelledby="st-std">
      <div className="ua-card-head">
        <h2 id="st-std" className="ua-card-title">
          {t('standardsTitle')}
        </h2>
      </div>
      <ul className="ua-plain-list">
        {items.map((item, index) => (
          <li key={item.id ?? index}>
            <span>{[item.code, item.title].filter(Boolean).join(' • ') || `#${index + 1}`}</span>
            {item.masteryLevel ? <Pill>{t(`mastery.${item.masteryLevel}`)}</Pill> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
